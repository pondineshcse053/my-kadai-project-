from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime

from ..database import get_db
from ..models import (
    StockTransfer, StockTransferItem, Branch, BranchInventory, 
    Product, InventoryBatch, StockMovement, User
)
from ..schemas import (
    StockTransferCreate, StockTransferStatusUpdate, StockTransferResponse
)
from ..security import get_current_admin

router = APIRouter(prefix="/stock-transfers", tags=["Stock Transfers"])

def generate_transfer_number(db: Session) -> str:
    today_str = datetime.utcnow().strftime("%Y%m%d")
    prefix = f"TRF-{today_str}-"
    last_transfer = db.query(StockTransfer).filter(
        StockTransfer.transfer_number.like(f"{prefix}%")
    ).order_by(StockTransfer.id.desc()).first()

    if last_transfer and last_transfer.transfer_number:
        try:
            last_seq = int(last_transfer.transfer_number.split("-")[-1])
            new_seq = last_seq + 1
        except Exception:
            new_seq = 1
    else:
        new_seq = 1

    return f"{prefix}{new_seq:04d}"

def format_transfer_response(t: StockTransfer) -> dict:
    items_list = []
    for item in t.items:
        items_list.append({
            "id": item.id,
            "product_id": item.product_id,
            "product_name": item.product.name if item.product else "Unknown Product",
            "quantity": item.quantity,
            "batch_id": item.batch_id,
            "batch_number": item.batch.batch_number if item.batch else None,
            "unit": item.product.unit if item.product else "units"
        })

    return {
        "id": t.id,
        "transfer_number": t.transfer_number,
        "from_branch_id": t.from_branch_id,
        "from_branch_name": t.from_branch.name if t.from_branch else "Source Branch",
        "to_branch_id": t.to_branch_id,
        "to_branch_name": t.to_branch.name if t.to_branch else "Destination Branch",
        "status": t.status,
        "notes": t.notes,
        "dispatched_at": t.dispatched_at,
        "received_at": t.received_at,
        "created_at": t.created_at,
        "items": items_list
    }

@router.get("", response_model=List[StockTransferResponse])
def get_transfers(
    branch_id: Optional[int] = Query(None, description="Filter transfers involving this branch"),
    status_filter: Optional[str] = Query(None, description="Filter by status (Requested/Approved/Dispatched/Received/Cancelled)"),
    db: Session = Depends(get_db)
):
    query = db.query(StockTransfer)
    if branch_id:
        query = query.filter((StockTransfer.from_branch_id == branch_id) | (StockTransfer.to_branch_id == branch_id))
    if status_filter:
        query = query.filter(StockTransfer.status == status_filter)

    transfers = query.order_by(StockTransfer.id.desc()).all()
    return [format_transfer_response(t) for t in transfers]

@router.post("", response_model=StockTransferResponse, status_code=status.HTTP_201_CREATED)
def create_stock_transfer(
    transfer_in: StockTransferCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    if transfer_in.from_branch_id == transfer_in.to_branch_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Source and destination branches cannot be the same."
        )

    from_b = db.query(Branch).filter(Branch.id == transfer_in.from_branch_id).first()
    to_b = db.query(Branch).filter(Branch.id == transfer_in.to_branch_id).first()

    if not from_b or not to_b:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Source or destination branch not found."
        )

    if not transfer_in.items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Transfer must include at least one item."
        )

    # Validate stock quantities in source branch
    for item in transfer_in.items:
        if item.quantity <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Transfer quantity must be greater than 0."
            )

        source_inv = db.query(BranchInventory).filter(
            BranchInventory.branch_id == transfer_in.from_branch_id,
            BranchInventory.product_id == item.product_id
        ).first()

        available_stock = source_inv.stock_quantity if source_inv else 0
        prod = db.query(Product).filter(Product.id == item.product_id).first()
        prod_name = prod.name if prod else f"Product #{item.product_id}"

        if item.quantity > available_stock:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot transfer {item.quantity} units of '{prod_name}'. Only {available_stock} units available in {from_b.name}."
            )

    transfer_num = generate_transfer_number(db)
    new_transfer = StockTransfer(
        transfer_number=transfer_num,
        from_branch_id=transfer_in.from_branch_id,
        to_branch_id=transfer_in.to_branch_id,
        status="Requested",
        notes=transfer_in.notes,
        created_by=admin.id,
        created_at=datetime.utcnow()
    )
    db.add(new_transfer)
    db.flush()

    for item in transfer_in.items:
        tr_item = StockTransferItem(
            transfer_id=new_transfer.id,
            product_id=item.product_id,
            quantity=item.quantity,
            batch_id=item.batch_id
        )
        db.add(tr_item)

    db.commit()
    db.refresh(new_transfer)

    return format_transfer_response(new_transfer)

@router.post("/{id}/status", response_model=StockTransferResponse)
def update_transfer_status(
    id: int,
    status_update: StockTransferStatusUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    transfer = db.query(StockTransfer).filter(StockTransfer.id == id).first()
    if not transfer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transfer not found.")

    new_status = status_update.status
    valid_transitions = {
        "Requested": ["Approved", "Cancelled"],
        "Approved": ["Dispatched", "Cancelled"],
        "Dispatched": ["Received", "Cancelled"],
        "Received": [],  # Terminal state
        "Cancelled": []  # Terminal state
    }

    if new_status not in valid_transitions.get(transfer.status, []):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status transition from '{transfer.status}' to '{new_status}'."
        )

    # 1. Transition to DISPATCHED -> Deduct from Source Branch
    if new_status == "Dispatched":
        for item in transfer.items:
            source_inv = db.query(BranchInventory).filter(
                BranchInventory.branch_id == transfer.from_branch_id,
                BranchInventory.product_id == item.product_id
            ).first()

            if not source_inv or source_inv.stock_quantity < item.quantity:
                prod = db.query(Product).filter(Product.id == item.product_id).first()
                p_name = prod.name if prod else f"Product #{item.product_id}"
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for '{p_name}' in source branch for dispatch."
                )

            # Deduct from source branch inventory
            prev_stock = source_inv.stock_quantity
            source_inv.stock_quantity -= item.quantity
            new_stock = source_inv.stock_quantity

            # Also sync master Product stock if source is Main Branch
            if transfer.from_branch_id == 1:
                prod = db.query(Product).filter(Product.id == item.product_id).first()
                if prod:
                    prod.stock_quantity = max(0, prod.stock_quantity - item.quantity)

            # Record stock movement log
            mv = StockMovement(
                product_id=item.product_id,
                quantity=-item.quantity,
                movement_type="Transfer Out",
                previous_stock=prev_stock,
                new_stock=new_stock,
                reference_number=transfer.transfer_number,
                reason=f"Dispatched to {transfer.to_branch.name}",
                user_id=admin.id,
                created_at=datetime.utcnow()
            )
            db.add(mv)

        transfer.dispatched_at = datetime.utcnow()

    # 2. Transition to RECEIVED -> Add to Destination Branch
    elif new_status == "Received":
        for item in transfer.items:
            dest_inv = db.query(BranchInventory).filter(
                BranchInventory.branch_id == transfer.to_branch_id,
                BranchInventory.product_id == item.product_id
            ).first()

            if not dest_inv:
                dest_inv = BranchInventory(
                    branch_id=transfer.to_branch_id,
                    product_id=item.product_id,
                    stock_quantity=item.quantity,
                    minimum_stock=10
                )
                db.add(dest_inv)
                prev_dest_stock = 0
                new_dest_stock = item.quantity
            else:
                prev_dest_stock = dest_inv.stock_quantity
                dest_inv.stock_quantity += item.quantity
                new_dest_stock = dest_inv.stock_quantity

            # If destination is Main Branch, sync master Product stock
            if transfer.to_branch_id == 1:
                prod = db.query(Product).filter(Product.id == item.product_id).first()
                if prod:
                    prod.stock_quantity += item.quantity

            # Record stock movement log
            mv = StockMovement(
                product_id=item.product_id,
                quantity=item.quantity,
                movement_type="Transfer In",
                previous_stock=prev_dest_stock,
                new_stock=new_dest_stock,
                reference_number=transfer.transfer_number,
                reason=f"Received from {transfer.from_branch.name}",
                user_id=admin.id,
                created_at=datetime.utcnow()
            )
            db.add(mv)

        transfer.received_at = datetime.utcnow()

    # 3. Transition to CANCELLED (if already dispatched, restore source stock)
    elif new_status == "Cancelled":
        if transfer.status == "Dispatched":
            for item in transfer.items:
                source_inv = db.query(BranchInventory).filter(
                    BranchInventory.branch_id == transfer.from_branch_id,
                    BranchInventory.product_id == item.product_id
                ).first()

                if source_inv:
                    prev_stock = source_inv.stock_quantity
                    source_inv.stock_quantity += item.quantity
                    new_stock = source_inv.stock_quantity

                    if transfer.from_branch_id == 1:
                        prod = db.query(Product).filter(Product.id == item.product_id).first()
                        if prod:
                            prod.stock_quantity += item.quantity

                    mv = StockMovement(
                        product_id=item.product_id,
                        quantity=item.quantity,
                        movement_type="Transfer Rollback",
                        previous_stock=prev_stock,
                        new_stock=new_stock,
                        reference_number=transfer.transfer_number,
                        reason=f"Restored from cancelled transfer {transfer.transfer_number}",
                        user_id=admin.id,
                        created_at=datetime.utcnow()
                    )
                    db.add(mv)

    transfer.status = new_status
    if status_update.notes:
        transfer.notes = (transfer.notes or "") + f" [{new_status}]: {status_update.notes}"

    db.commit()
    db.refresh(transfer)

    return format_transfer_response(transfer)
