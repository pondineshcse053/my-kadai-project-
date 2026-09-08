from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime, timedelta

from ..database import get_db
from ..models import (
    InventoryBatch, Product, Supplier, Branch, User
)
from ..schemas import (
    InventoryBatchCreate, InventoryBatchResponse, BatchExpiryAlertsResponse
)
from ..security import get_current_admin

router = APIRouter(prefix="/batches", tags=["Batch & FEFO Management"])

def format_batch_response(b: InventoryBatch) -> dict:
    today_str = datetime.utcnow().date().isoformat()
    try:
        exp_date = datetime.strptime(b.expiry_date, "%Y-%m-%d").date()
        today_date = datetime.utcnow().date()
        days_to_expiry = (exp_date - today_date).days
    except Exception:
        days_to_expiry = 999

    if days_to_expiry < 0:
        expiry_status = "EXPIRED"
    elif days_to_expiry <= 30:
        expiry_status = "EXPIRING SOON"
    else:
        expiry_status = "VALID"

    return {
        "id": b.id,
        "batch_number": b.batch_number,
        "product_id": b.product_id,
        "product_name": b.product.name if b.product else "Unknown Product",
        "category_name": b.product.category.name if b.product and b.product.category else "Uncategorized",
        "unit": b.product.unit if b.product else "units",
        "supplier_id": b.supplier_id,
        "supplier_name": b.supplier.name if b.supplier else "Direct Purchase",
        "branch_id": b.branch_id,
        "branch_name": b.branch.name if b.branch else "Main Branch",
        "manufacturing_date": b.manufacturing_date,
        "expiry_date": b.expiry_date,
        "initial_quantity": b.initial_quantity,
        "quantity": b.quantity,
        "cost_price": b.cost_price,
        "status": b.status,
        "days_to_expiry": days_to_expiry,
        "expiry_status": expiry_status,
        "created_at": b.created_at
    }

@router.get("", response_model=List[InventoryBatchResponse])
def get_batches(
    product_id: Optional[int] = Query(None, description="Filter by product ID"),
    branch_id: Optional[int] = Query(None, description="Filter by branch ID"),
    status_filter: Optional[str] = Query(None, description="Filter by status (active/depleted/expired)"),
    db: Session = Depends(get_db)
):
    query = db.query(InventoryBatch)
    if product_id:
        query = query.filter(InventoryBatch.product_id == product_id)
    if branch_id:
        query = query.filter(InventoryBatch.branch_id == branch_id)
    if status_filter:
        query = query.filter(InventoryBatch.status == status_filter)

    # FEFO Order: Earliest expiry date first
    batches = query.order_by(InventoryBatch.expiry_date.asc(), InventoryBatch.id.asc()).all()
    return [format_batch_response(b) for b in batches]

@router.post("", response_model=InventoryBatchResponse, status_code=status.HTTP_201_CREATED)
def create_batch(
    batch_in: InventoryBatchCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    prod = db.query(Product).filter(Product.id == batch_in.product_id).first()
    if not prod:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    if batch_in.quantity <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Batch quantity must be greater than 0.")

    new_batch = InventoryBatch(
        batch_number=batch_in.batch_number,
        product_id=batch_in.product_id,
        supplier_id=batch_in.supplier_id,
        purchase_id=batch_in.purchase_id,
        branch_id=batch_in.branch_id or 1,
        manufacturing_date=batch_in.manufacturing_date,
        expiry_date=batch_in.expiry_date,
        initial_quantity=batch_in.quantity,
        quantity=batch_in.quantity,
        cost_price=batch_in.cost_price or prod.cost_price or 0.0,
        status="active",
        received_date=datetime.utcnow(),
        created_at=datetime.utcnow()
    )
    db.add(new_batch)
    db.commit()
    db.refresh(new_batch)

    return format_batch_response(new_batch)

@router.get("/expiry-alerts", response_model=BatchExpiryAlertsResponse)
def get_batch_expiry_alerts(
    branch_id: Optional[int] = Query(None, description="Optional branch filter"),
    db: Session = Depends(get_db)
):
    today = datetime.utcnow().date()
    today_str = today.isoformat()
    d7_str = (today + timedelta(days=7)).isoformat()
    d30_str = (today + timedelta(days=30)).isoformat()
    d60_str = (today + timedelta(days=60)).isoformat()

    query = db.query(InventoryBatch).filter(
        InventoryBatch.quantity > 0,
        InventoryBatch.status != "depleted"
    )
    if branch_id:
        query = query.filter(InventoryBatch.branch_id == branch_id)

    all_active_batches = query.order_by(InventoryBatch.expiry_date.asc()).all()

    expired_list = []
    exp_7d_list = []
    exp_30d_list = []
    exp_60d_list = []
    total_at_risk_val = 0.0

    for b in all_active_batches:
        b_formatted = format_batch_response(b)
        exp_date_str = b.expiry_date

        if exp_date_str < today_str:
            expired_list.append(b_formatted)
            total_at_risk_val += b.quantity * b.cost_price
        elif exp_date_str <= d7_str:
            exp_7d_list.append(b_formatted)
            total_at_risk_val += b.quantity * b.cost_price
        elif exp_date_str <= d30_str:
            exp_30d_list.append(b_formatted)
            total_at_risk_val += b.quantity * b.cost_price
        elif exp_date_str <= d60_str:
            exp_60d_list.append(b_formatted)

    return {
        "expired_batches": expired_list,
        "expiring_7d_batches": exp_7d_list,
        "expiring_30d_batches": exp_30d_list,
        "expiring_60d_batches": exp_60d_list,
        "total_expired_count": len(expired_list),
        "total_expiring_soon_count": len(exp_7d_list) + len(exp_30d_list),
        "total_at_risk_value": round(total_at_risk_val, 2)
    }

@router.get("/fefo-preview")
def preview_fefo_deduction(
    product_id: int = Query(...),
    quantity: int = Query(..., ge=1),
    branch_id: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    today_str = datetime.utcnow().date().isoformat()
    query = db.query(InventoryBatch).filter(
        InventoryBatch.product_id == product_id,
        InventoryBatch.quantity > 0,
        InventoryBatch.status == "active",
        InventoryBatch.expiry_date >= today_str
    )
    if branch_id:
        query = query.filter(InventoryBatch.branch_id == branch_id)

    valid_batches = query.order_by(InventoryBatch.expiry_date.asc()).all()

    remaining_needed = quantity
    allocations = []

    for b in valid_batches:
        if remaining_needed <= 0:
            break
        deduct = min(b.quantity, remaining_needed)
        allocations.append({
            "batch_id": b.id,
            "batch_number": b.batch_number,
            "expiry_date": b.expiry_date,
            "available_in_batch": b.quantity,
            "deduct_quantity": deduct
        })
        remaining_needed -= deduct

    return {
        "product_id": product_id,
        "requested_quantity": quantity,
        "fulfilled_quantity": quantity - remaining_needed,
        "shortage": max(0, remaining_needed),
        "batch_allocations": allocations
    }
