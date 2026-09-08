from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/suppliers", tags=["Suppliers"])

@router.get("", response_model=List[schemas.SupplierResponse])
def list_suppliers(
    search: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    query = db.query(models.Supplier)
    
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (models.Supplier.name.like(search_filter)) |
            (models.Supplier.company_name.like(search_filter)) |
            (models.Supplier.phone.like(search_filter)) |
            (models.Supplier.city.like(search_filter))
        )
        
    if status:
        query = query.filter(models.Supplier.status == status)
        
    return query.order_by(models.Supplier.name.asc()).all()


@router.post("", response_model=schemas.SupplierResponse, status_code=status.HTTP_201_CREATED)
def create_supplier(
    supplier_in: schemas.SupplierCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    supplier = models.Supplier(**supplier_in.model_dump())
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    return supplier


@router.get("/payments", response_model=List[schemas.SupplierPaymentDetailsResponse])
def list_supplier_payments(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    return db.query(models.SupplierPayment).options(
        joinedload(models.SupplierPayment.supplier)
    ).order_by(models.SupplierPayment.payment_date.desc()).all()


@router.get("/{supplier_id}", response_model=schemas.SupplierDetailsResponse)
def get_supplier_details(
    supplier_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    supplier = db.query(models.Supplier).filter(models.Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
        
    # Get purchase history (excluding Cancelled POs for calculations)
    purchases = db.query(models.Purchase)\
                  .options(joinedload(models.Purchase.items).joinedload(models.PurchaseItem.product))\
                  .filter(models.Purchase.supplier_id == supplier_id)\
                  .order_by(models.Purchase.purchase_date.desc())\
                  .all()
                  
    # Total purchases count (received or ordered)
    active_purchases = [p for p in purchases if p.status != "Cancelled"]
    total_purchases = len(active_purchases)
    
    # Total purchase amount
    total_purchase_amount = sum(p.total_amount for p in active_purchases)
    
    # Total supplier payments
    payments = db.query(models.SupplierPayment)\
                 .filter(models.SupplierPayment.supplier_id == supplier_id)\
                 .order_by(models.SupplierPayment.payment_date.desc())\
                 .all()
                 
    total_paid = sum(pay.amount for pay in payments)
    pending_payment = max(total_purchase_amount - total_paid, 0.0)
    
    # Products supplied (extract distinct products from Received purchases)
    products_map = {}
    for p in purchases:
        if p.status == "Received":
            for item in p.items:
                if item.product and item.product_id not in products_map:
                    products_map[item.product_id] = item.product
                    
    products_supplied = list(products_map.values())
    
    # Return structured details
    return schemas.SupplierDetailsResponse(
        supplier=supplier,
        total_purchases=total_purchases,
        total_purchase_amount=total_purchase_amount,
        pending_supplier_payment=pending_payment,
        products_supplied=products_supplied,
        purchase_history=purchases,
        payment_history=payments
    )


@router.put("/{supplier_id}", response_model=schemas.SupplierResponse)
def update_supplier(
    supplier_id: int,
    supplier_in: schemas.SupplierUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    supplier = db.query(models.Supplier).filter(models.Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
        
    update_data = supplier_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(supplier, field, value)
        
    db.commit()
    db.refresh(supplier)
    return supplier


@router.delete("/{supplier_id}")
def delete_supplier(
    supplier_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    supplier = db.query(models.Supplier).filter(models.Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
        
    # Check if supplier has non-cancelled purchases
    has_purchases = db.query(models.Purchase).filter(
        models.Purchase.supplier_id == supplier_id,
        models.Purchase.status != "Cancelled"
    ).count() > 0
    
    if has_purchases:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete supplier with active purchase orders. Deactivate them instead."
        )
        
    db.delete(supplier)
    db.commit()
    return {"message": "Supplier deleted successfully"}


@router.post("/{supplier_id}/payments", response_model=schemas.SupplierPaymentResponse, status_code=status.HTTP_201_CREATED)
def record_supplier_payment(
    supplier_id: int,
    payment_in: schemas.SupplierPaymentCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    supplier = db.query(models.Supplier).filter(models.Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
        
    # Verify purchase PO if provided
    if payment_in.purchase_id:
        purchase = db.query(models.Purchase).filter(
            models.Purchase.id == payment_in.purchase_id,
            models.Purchase.supplier_id == supplier_id
        ).first()
        if not purchase:
            raise HTTPException(status_code=400, detail="Specified purchase order does not exist or belongs to another supplier")
            
    payment = models.SupplierPayment(
        supplier_id=supplier_id,
        purchase_id=payment_in.purchase_id,
        amount=payment_in.amount,
        payment_date=payment_in.payment_date or datetime.utcnow(),
        payment_method=payment_in.payment_method,
        reference_number=payment_in.reference_number,
        notes=payment_in.notes
    )
    db.add(payment)
    db.commit()
    
    # Recalculate payment status of the specific purchase order if linked
    if payment_in.purchase_id:
        purchase = db.query(models.Purchase).options(joinedload(models.Purchase.payments)).filter(models.Purchase.id == payment_in.purchase_id).first()
        total_paid_for_po = sum(pay.amount for pay in purchase.payments)
        
        if total_paid_for_po >= purchase.total_amount:
            purchase.payment_status = "Paid"
        elif total_paid_for_po > 0:
            purchase.payment_status = "Partially Paid"
        else:
            purchase.payment_status = "Pending"
            
        db.commit()
        
    db.refresh(payment)
    return payment
