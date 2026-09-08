from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/stock-movements", tags=["Stock Movements"])

@router.get("", response_model=List[schemas.StockMovementResponse])
def list_stock_movements(
    product_id: Optional[int] = None,
    movement_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    query = db.query(models.StockMovement).options(
        joinedload(models.StockMovement.product),
        joinedload(models.StockMovement.user)
    )
    
    if product_id:
        query = query.filter(models.StockMovement.product_id == product_id)
        
    if movement_type:
        query = query.filter(models.StockMovement.movement_type == movement_type)
        
    return query.order_by(models.StockMovement.created_at.desc()).all()


@router.post("/adjust", response_model=schemas.StockMovementResponse, status_code=status.HTTP_201_CREATED)
def manual_stock_adjustment(
    adjustment: schemas.StockMovementManualAdjust,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    # Verify product exists
    product = db.query(models.Product).filter(models.Product.id == adjustment.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    valid_movement_types = ["Manual Adjustment", "Damage", "Expired"]
    if adjustment.movement_type not in valid_movement_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid movement type. Must be one of {valid_movement_types}"
        )
        
    previous_stock = product.stock_quantity
    new_stock = previous_stock + adjustment.quantity
    
    if new_stock < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Adjustment would result in negative stock. Current: {previous_stock}, Requested change: {adjustment.quantity}"
        )
        
    # Update product stock
    product.stock_quantity = new_stock
    
    # Create StockMovement
    movement = models.StockMovement(
        product_id=product.id,
        quantity=adjustment.quantity,
        movement_type=adjustment.movement_type,
        previous_stock=previous_stock,
        new_stock=new_stock,
        reason=adjustment.reason,
        user_id=current_user.id
    )
    db.add(movement)
    db.commit()
    db.refresh(movement)
    
    return movement
