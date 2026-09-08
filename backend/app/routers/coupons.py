from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/coupons", tags=["Coupons"])

@router.get("", response_model=List[schemas.CouponResponse])
def get_coupons(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    return db.query(models.Coupon).order_by(models.Coupon.created_at.desc()).all()

@router.post("", response_model=schemas.CouponResponse)
def create_coupon(
    coupon_in: schemas.CouponCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    existing = db.query(models.Coupon).filter(models.Coupon.code == coupon_in.code.upper()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Coupon with code '{coupon_in.code}' already exists."
        )
        
    db_coupon = models.Coupon(
        code=coupon_in.code.upper(),
        discount_type=coupon_in.discount_type,
        percentage_discount=coupon_in.percentage_discount,
        fixed_amount_discount=coupon_in.fixed_amount_discount,
        min_order_amount=coupon_in.min_order_amount,
        max_discount=coupon_in.max_discount,
        start_date=coupon_in.start_date,
        expiry_date=coupon_in.expiry_date,
        usage_limit=coupon_in.usage_limit,
        is_active=coupon_in.is_active
    )
    db.add(db_coupon)
    db.commit()
    db.refresh(db_coupon)
    return db_coupon

@router.get("/{coupon_id}", response_model=schemas.CouponResponse)
def get_coupon(
    coupon_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    coupon = db.query(models.Coupon).filter(models.Coupon.id == coupon_id).first()
    if not coupon:
        raise HTTPException(status_code=404, detail="Coupon not found")
    return coupon

@router.put("/{coupon_id}", response_model=schemas.CouponResponse)
def update_coupon(
    coupon_id: int,
    coupon_in: schemas.CouponUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    coupon = db.query(models.Coupon).filter(models.Coupon.id == coupon_id).first()
    if not coupon:
        raise HTTPException(status_code=404, detail="Coupon not found")
        
    update_data = coupon_in.model_dump(exclude_unset=True)
    if "code" in update_data:
        update_data["code"] = update_data["code"].upper()
        # Check uniqueness
        existing = db.query(models.Coupon).filter(
            models.Coupon.code == update_data["code"],
            models.Coupon.id != coupon_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Coupon with code '{update_data['code']}' already exists."
            )
            
    for field, value in update_data.items():
        setattr(coupon, field, value)
        
    db.commit()
    db.refresh(coupon)
    return coupon

@router.delete("/{coupon_id}")
def delete_coupon(
    coupon_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    coupon = db.query(models.Coupon).filter(models.Coupon.id == coupon_id).first()
    if not coupon:
        raise HTTPException(status_code=404, detail="Coupon not found")
    db.delete(coupon)
    db.commit()
    return {"message": "Coupon deleted successfully"}

@router.post("/validate", response_model=schemas.CouponValidateResponse)
def validate_coupon(
    request: schemas.CouponValidateRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    coupon = db.query(models.Coupon).filter(
        models.Coupon.code == request.code.upper()
    ).first()
    
    if not coupon:
        return schemas.CouponValidateResponse(
            valid=False,
            discount_amount=0.0,
            message="Invalid coupon code."
        )
        
    if not coupon.is_active:
        return schemas.CouponValidateResponse(
            valid=False,
            discount_amount=0.0,
            message="This coupon is no longer active."
        )
        
    now = datetime.utcnow()
    if coupon.start_date and coupon.start_date > now:
        return schemas.CouponValidateResponse(
            valid=False,
            discount_amount=0.0,
            message="This coupon is not active yet."
        )
        
    if coupon.expiry_date and coupon.expiry_date < now:
        return schemas.CouponValidateResponse(
            valid=False,
            discount_amount=0.0,
            message="This coupon has expired."
        )
        
    if request.subtotal < coupon.min_order_amount:
        return schemas.CouponValidateResponse(
            valid=False,
            discount_amount=0.0,
            message=f"Minimum purchase amount to use this coupon is ₹{coupon.min_order_amount}."
        )
        
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return schemas.CouponValidateResponse(
            valid=False,
            discount_amount=0.0,
            message="This coupon has reached its usage limit."
        )
        
    # Check if this user has already used this coupon
    already_used = db.query(models.CouponUsage).filter(
        models.CouponUsage.coupon_id == coupon.id,
        models.CouponUsage.user_id == current_user.id
    ).first()
    if already_used:
         return schemas.CouponValidateResponse(
            valid=False,
            discount_amount=0.0,
            message="You have already used this coupon code."
        )
        
    # Calculate discount
    discount = 0.0
    if coupon.discount_type == "percentage":
        discount = (request.subtotal * coupon.percentage_discount) / 100.0
        if coupon.max_discount > 0 and discount > coupon.max_discount:
            discount = coupon.max_discount
    else: # fixed
        discount = coupon.fixed_amount_discount
        
    discount = min(discount, request.subtotal)
    
    return schemas.CouponValidateResponse(
        valid=True,
        discount_amount=discount,
        message="Coupon applied successfully!"
    )
