from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from typing import List
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/cart", tags=["Cart"])

@router.get("", response_model=List[schemas.CartResponse])
def get_cart_items(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    return db.query(models.Cart)\
        .options(joinedload(models.Cart.product).joinedload(models.Product.category))\
        .filter(models.Cart.user_id == current_user.id)\
        .all()


@router.post("", response_model=schemas.CartResponse)
def add_to_cart(
    cart_in: schemas.CartCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Verify product exists
    product = db.query(models.Product).filter(models.Product.id == cart_in.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    # Check if item is already in user's cart
    existing_item = db.query(models.Cart).filter(
        models.Cart.user_id == current_user.id,
        models.Cart.product_id == cart_in.product_id
    ).first()
    
    if existing_item:
        existing_item.quantity += cart_in.quantity
        db.commit()
        db.refresh(existing_item)
        cart_item = existing_item
    else:
        cart_item = models.Cart(
            user_id=current_user.id,
            product_id=cart_in.product_id,
            quantity=cart_in.quantity
        )
        db.add(cart_item)
        db.commit()
        db.refresh(cart_item)
        
    return db.query(models.Cart)\
        .options(joinedload(models.Cart.product).joinedload(models.Product.category))\
        .filter(models.Cart.id == cart_item.id)\
        .first()


@router.put("/{cart_item_id}", response_model=schemas.CartResponse)
def update_cart_item(
    cart_item_id: int,
    cart_in: schemas.CartUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    cart_item = db.query(models.Cart).filter(
        models.Cart.id == cart_item_id,
        models.Cart.user_id == current_user.id
    ).first()
    
    if not cart_item:
        raise HTTPException(status_code=404, detail="Cart item not found")
        
    cart_item.quantity = cart_in.quantity
    db.commit()
    db.refresh(cart_item)
    
    return db.query(models.Cart)\
        .options(joinedload(models.Cart.product).joinedload(models.Product.category))\
        .filter(models.Cart.id == cart_item.id)\
        .first()


@router.delete("/{cart_item_id}")
def delete_cart_item(
    cart_item_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    cart_item = db.query(models.Cart).filter(
        models.Cart.id == cart_item_id,
        models.Cart.user_id == current_user.id
    ).first()
    
    if not cart_item:
        raise HTTPException(status_code=404, detail="Cart item not found")
        
    db.delete(cart_item)
    db.commit()
    return {"message": "Item removed from cart"}


@router.delete("")
def clear_cart(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    db.query(models.Cart).filter(models.Cart.user_id == current_user.id).delete()
    db.commit()
    return {"message": "Cart cleared successfully"}
