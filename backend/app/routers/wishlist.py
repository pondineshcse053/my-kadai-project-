from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from typing import List
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/wishlist", tags=["Wishlist"])

@router.get("", response_model=List[schemas.WishlistResponse])
def get_wishlist(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    return db.query(models.Wishlist).options(
        joinedload(models.Wishlist.product).joinedload(models.Product.category)
    ).filter(models.Wishlist.user_id == current_user.id).all()

@router.post("", response_model=schemas.WishlistResponse)
def add_to_wishlist(
    wishlist_in: schemas.WishlistCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Verify product exists
    product = db.query(models.Product).filter(models.Product.id == wishlist_in.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    # Check if already in wishlist
    existing = db.query(models.Wishlist).filter(
        models.Wishlist.user_id == current_user.id,
        models.Wishlist.product_id == wishlist_in.product_id
    ).first()
    if existing:
        return existing
        
    db_wishlist = models.Wishlist(
        user_id=current_user.id,
        product_id=wishlist_in.product_id
    )
    db.add(db_wishlist)
    db.commit()
    db.refresh(db_wishlist)
    
    return db.query(models.Wishlist).options(
        joinedload(models.Wishlist.product).joinedload(models.Product.category)
    ).filter(models.Wishlist.id == db_wishlist.id).first()

@router.delete("/{product_id}")
def remove_from_wishlist(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    db_wishlist = db.query(models.Wishlist).filter(
        models.Wishlist.user_id == current_user.id,
        models.Wishlist.product_id == product_id
    ).first()
    
    if not db_wishlist:
        raise HTTPException(status_code=404, detail="Product not found in wishlist")
        
    db.delete(db_wishlist)
    db.commit()
    return {"message": "Product removed from wishlist"}

@router.post("/move-to-cart/{product_id}")
def move_wishlist_to_cart(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Find wishlist item
    db_wishlist = db.query(models.Wishlist).filter(
        models.Wishlist.user_id == current_user.id,
        models.Wishlist.product_id == product_id
    ).first()
    
    if not db_wishlist:
        raise HTTPException(status_code=404, detail="Product not in wishlist")
        
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product or product.status != "active":
        raise HTTPException(status_code=400, detail="Product is not active or unavailable")
        
    if product.stock_quantity <= 0:
        raise HTTPException(status_code=400, detail="Product is currently out of stock")
        
    # Check if already in cart
    db_cart = db.query(models.Cart).filter(
        models.Cart.user_id == current_user.id,
        models.Cart.product_id == product_id
    ).first()
    
    if db_cart:
        db_cart.quantity += 1
    else:
        db_cart = models.Cart(
            user_id=current_user.id,
            product_id=product_id,
            quantity=1
        )
        db.add(db_cart)
        
    # Delete from wishlist
    db.delete(db_wishlist)
    db.commit()
    return {"message": "Product moved to cart"}
