from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/users", tags=["Users"])

class CustomerAnalyticsResponse(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str] = None
    role: str
    created_at: Optional[str] = None
    total_orders: int
    total_spending: float
    last_order_date: Optional[str] = None
    is_active: bool

@router.get("", response_model=List[schemas.UserResponse])
def get_users(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    return db.query(models.User).order_by(models.User.name.asc()).all()


@router.get("/analytics", response_model=List[CustomerAnalyticsResponse])
def get_customer_analytics(
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    query = db.query(models.User)
    
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (models.User.name.like(search_filter)) |
            (models.User.email.like(search_filter)) |
            (models.User.phone.like(search_filter))
        )
        
    customers = query.all()
    
    analytics = []
    for user in customers:
        # Get orders count and total spending
        orders = db.query(models.Order).filter(
            models.Order.user_id == user.id,
            models.Order.status != "Cancelled"
        ).all()
        
        total_orders = len(orders)
        total_spending = sum(o.final_amount for o in orders)
        
        last_order = db.query(models.Order).filter(
            models.Order.user_id == user.id
        ).order_by(models.Order.created_at.desc()).first()
        
        last_order_date = last_order.created_at.strftime("%Y-%m-%d %H:%M") if last_order else None
        
        analytics.append(CustomerAnalyticsResponse(
            id=user.id,
            name=user.name,
            email=user.email,
            phone=user.phone,
            role=user.role,
            created_at=user.created_at.isoformat() if user.created_at else None,
            total_orders=total_orders,
            total_spending=total_spending,
            last_order_date=last_order_date,
            is_active=user.is_active if user.is_active is not None else True
        ))
        
    return analytics


@router.get("/{user_id}", response_model=schemas.UserResponse)
def get_user_by_id(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.put("/{user_id}/role", response_model=schemas.UserResponse)
def update_user_role(
    user_id: int,
    role: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    if role not in ["admin", "customer"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Role must be either 'admin' or 'customer'"
        )
        
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    user.role = role
    db.commit()
    db.refresh(user)
    return user


@router.put("/{user_id}", response_model=schemas.UserResponse)
def update_user_profile(
    user_id: int,
    profile_in: schemas.UserUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Customers can only update their own profile, admins can update any profile
    if current_user.role != "admin" and current_user.id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to update this profile"
        )
        
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if profile_in.name is not None:
        user.name = profile_in.name
    if profile_in.phone is not None:
        user.phone = profile_in.phone
    if profile_in.address is not None:
        user.address = profile_in.address
    if profile_in.password is not None:
        user.hashed_password = security.get_password_hash(profile_in.password)
        
    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Prevent admin from deleting themselves
    if user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot delete your own account"
        )
        
    db.delete(user)
    db.commit()
    return {"message": "User deleted successfully"}
