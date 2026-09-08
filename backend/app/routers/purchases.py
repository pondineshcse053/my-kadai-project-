from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/purchases", tags=["Purchases"])

@router.get("", response_model=List[schemas.PurchaseResponse])
def list_purchases(
    supplier_id: Optional[int] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    query = db.query(models.Purchase).options(
        joinedload(models.Purchase.supplier),
        joinedload(models.Purchase.items).joinedload(models.PurchaseItem.product),
        joinedload(models.Purchase.payments)
    )
    
    if supplier_id:
        query = query.filter(models.Purchase.supplier_id == supplier_id)
        
    if status:
        query = query.filter(models.Purchase.status == status)
        
    return query.order_by(models.Purchase.purchase_date.desc()).all()


@router.post("", response_model=schemas.PurchaseResponse, status_code=status.HTTP_201_CREATED)
def create_purchase(
    purchase_in: schemas.PurchaseCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    # Verify supplier exists
    supplier = db.query(models.Supplier).filter(models.Supplier.id == purchase_in.supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=400, detail="Supplier not found")
        
    # Generate unique purchase number PO-YYYYMMDD-XXXX
    today_str = datetime.utcnow().strftime("%Y%m%d")
    po_count = db.query(models.Purchase).filter(models.Purchase.purchase_number.like(f"PO-{today_str}-%")).count()
    purchase_number = f"PO-{today_str}-{(po_count + 1):04d}"
    
    # Calculate subtotal based on items
    subtotal = 0.0
    for item in purchase_in.items:
        # Verify product exists
        prod = db.query(models.Product).filter(models.Product.id == item.product_id).first()
        if not prod:
            raise HTTPException(status_code=400, detail=f"Product with ID {item.product_id} not found")
        subtotal += item.quantity * item.cost_price + item.tax
        
    grand_total = max(subtotal - purchase_in.discount, 0.0) + purchase_in.tax
    
    # Create Purchase
    purchase = models.Purchase(
        purchase_number=purchase_number,
        supplier_id=purchase_in.supplier_id,
        purchase_date=purchase_in.purchase_date or datetime.utcnow(),
        invoice_number=purchase_in.invoice_number,
        discount=purchase_in.discount,
        tax=purchase_in.tax,
        total_amount=grand_total,
        payment_status="Pending",
        status=purchase_in.status,
        notes=purchase_in.notes
    )
    db.add(purchase)
    db.commit()
    db.refresh(purchase)
    
    # Create PurchaseItems
    for item in purchase_in.items:
        db_item = models.PurchaseItem(
            purchase_id=purchase.id,
            product_id=item.product_id,
            quantity=item.quantity,
            cost_price=item.cost_price,
            selling_price=item.selling_price,
            tax=item.tax
        )
        db.add(db_item)
        
    db.commit()
    
    # If initial status is set to Received on creation, run receiving updates
    if purchase_in.status == "Received":
        # Reset status to draft for receiving logic to run safely
        purchase.status = "Draft"
        db.commit()
        receive_purchase_order(purchase.id, db)
        
    return db.query(models.Purchase).options(
        joinedload(models.Purchase.supplier),
        joinedload(models.Purchase.items).joinedload(models.PurchaseItem.product),
        joinedload(models.Purchase.payments)
    ).filter(models.Purchase.id == purchase.id).first()


@router.get("/{purchase_id}", response_model=schemas.PurchaseResponse)
def get_purchase(
    purchase_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    purchase = db.query(models.Purchase).options(
        joinedload(models.Purchase.supplier),
        joinedload(models.Purchase.items).joinedload(models.PurchaseItem.product),
        joinedload(models.Purchase.payments)
    ).filter(models.Purchase.id == purchase_id).first()
    
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase order not found")
        
    return purchase


@router.put("/{purchase_id}/status", response_model=schemas.PurchaseResponse)
def update_purchase_status(
    purchase_id: int,
    status_update: schemas.PurchaseUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    purchase = db.query(models.Purchase).filter(models.Purchase.id == purchase_id).first()
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase order not found")
        
    valid_statuses = ["Draft", "Ordered", "Received", "Cancelled"]
    if status_update.status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of {valid_statuses}")
        
    if purchase.status == "Received":
        raise HTTPException(status_code=400, detail="Cannot change status of an already RECEIVED purchase order.")
        
    old_status = purchase.status
    new_status = status_update.status
    
    if new_status == "Received":
        # Run receiving logic (increases stock, updates cost price, inserts StockMovement)
        receive_purchase_order(purchase_id, db)
    else:
        purchase.status = new_status
        db.commit()
        
    return db.query(models.Purchase).options(
        joinedload(models.Purchase.supplier),
        joinedload(models.Purchase.items).joinedload(models.PurchaseItem.product),
        joinedload(models.Purchase.payments)
    ).filter(models.Purchase.id == purchase_id).first()


@router.put("/{purchase_id}", response_model=schemas.PurchaseResponse)
def update_purchase(
    purchase_id: int,
    purchase_in: schemas.PurchaseUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    purchase = db.query(models.Purchase).filter(models.Purchase.id == purchase_id).first()
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase order not found")
        
    # Prevent editing if received
    if purchase.status == "Received" and purchase_in.status != "Received":
        raise HTTPException(status_code=400, detail="Cannot edit a received purchase order.")
        
    update_data = purchase_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if field == "status" and value == "Received" and purchase.status != "Received":
            # If changing status to Received, invoke the service method
            receive_purchase_order(purchase_id, db)
        elif field != "status":
            setattr(purchase, field, value)
            
    db.commit()
    
    return db.query(models.Purchase).options(
        joinedload(models.Purchase.supplier),
        joinedload(models.Purchase.items).joinedload(models.PurchaseItem.product),
        joinedload(models.Purchase.payments)
    ).filter(models.Purchase.id == purchase_id).first()


@router.delete("/{purchase_id}")
def delete_purchase_order(
    purchase_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    purchase = db.query(models.Purchase).filter(models.Purchase.id == purchase_id).first()
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase order not found")
        
    if purchase.status == "Received":
        raise HTTPException(status_code=400, detail="Cannot delete a received purchase order.")
        
    db.delete(purchase)
    db.commit()
    return {"message": "Purchase order deleted successfully"}


def receive_purchase_order(purchase_id: int, db: Session):
    purchase = db.query(models.Purchase).options(
        joinedload(models.Purchase.items).joinedload(models.PurchaseItem.product)
    ).filter(models.Purchase.id == purchase_id).first()
    
    if not purchase:
        return
        
    # Guard to prevent duplicate stock updates
    if purchase.status == "Received":
        return
        
    # Update products stock and average cost
    for item in purchase.items:
        product = item.product
        if not product:
            continue
            
        previous_stock = product.stock_quantity
        new_stock = previous_stock + item.quantity
        
        # Calculate new weighted average cost price
        if new_stock > 0:
            total_current_cost = max(previous_stock, 0) * product.cost_price
            total_purchased_cost = item.quantity * item.cost_price
            new_cost_price = (total_current_cost + total_purchased_cost) / new_stock
        else:
            new_cost_price = item.cost_price
            
        # Update product attributes
        product.cost_price = round(new_cost_price, 2)
        target_branch_id = purchase.branch_id or 1

        # 1. Update Branch Inventory
        b_inv = db.query(models.BranchInventory).filter(
            models.BranchInventory.branch_id == target_branch_id,
            models.BranchInventory.product_id == product.id
        ).first()

        if not b_inv:
            b_inv = models.BranchInventory(
                branch_id=target_branch_id,
                product_id=product.id,
                stock_quantity=item.quantity,
                minimum_stock=product.minimum_stock or 10
            )
            db.add(b_inv)
        else:
            b_inv.stock_quantity += item.quantity

        # 2. Master Product Stock sync
        product.stock_quantity = new_stock
        product.price = item.selling_price # Automatically update product price based on PO

        # 3. Create InventoryBatch for FEFO
        batch_num = f"BCH-{purchase.purchase_number}-{product.id}"
        exp_date = product.expiry_date or (datetime.utcnow() + datetime.timedelta(days=180)).strftime("%Y-%m-%d")
        
        batch = models.InventoryBatch(
            batch_number=batch_num,
            product_id=product.id,
            supplier_id=purchase.supplier_id,
            purchase_id=purchase.id,
            branch_id=target_branch_id,
            manufacturing_date=datetime.utcnow().strftime("%Y-%m-%d"),
            expiry_date=exp_date,
            initial_quantity=item.quantity,
            quantity=item.quantity,
            cost_price=item.cost_price,
            status="active",
            received_date=datetime.utcnow(),
            created_at=datetime.utcnow()
        )
        db.add(batch)
        
        # 4. Create StockMovement audit record
        movement = models.StockMovement(
            product_id=product.id,
            quantity=item.quantity,
            movement_type="Purchase",
            previous_stock=previous_stock,
            new_stock=new_stock,
            reference_number=purchase.purchase_number,
            reason=f"Purchase order received: {purchase.purchase_number} (Branch ID: {target_branch_id})",
            user_id=None # System updated
        )
        db.add(movement)
        
    # Update purchase status to Received
    purchase.status = "Received"
    db.commit()
