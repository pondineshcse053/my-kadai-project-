from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import List, Optional
from pydantic import BaseModel
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/reviews", tags=["Reviews"])

class StarDistribution(BaseModel):
    stars_1: int = 0
    stars_2: int = 0
    stars_3: int = 0
    stars_4: int = 0
    stars_5: int = 0

class ProductReviewsSummary(BaseModel):
    average_rating: float
    total_reviews: int
    star_distribution: StarDistribution
    reviews: List[schemas.ReviewResponse]

@router.get("/product/{product_id}", response_model=ProductReviewsSummary)
def get_product_reviews(product_id: int, db: Session = Depends(get_db)):
    # Verify product exists
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    # Get active reviews
    reviews = db.query(models.Review).options(
        joinedload(models.Review.user)
    ).filter(
        models.Review.product_id == product_id,
        models.Review.is_hidden == False
    ).order_by(models.Review.created_at.desc()).all()
    
    # Calculate star distribution
    dist = StarDistribution()
    for r in reviews:
        if r.rating == 1: dist.stars_1 += 1
        elif r.rating == 2: dist.stars_2 += 1
        elif r.rating == 3: dist.stars_3 += 1
        elif r.rating == 4: dist.stars_4 += 1
        elif r.rating == 5: dist.stars_5 += 1
        
    total_reviews = len(reviews)
    avg_rating = 0.0
    if total_reviews > 0:
        avg_rating = round(sum(r.rating for r in reviews) / total_reviews, 1)
        
    return ProductReviewsSummary(
        average_rating=avg_rating,
        total_reviews=total_reviews,
        star_distribution=dist,
        reviews=reviews
    )

@router.post("", response_model=schemas.ReviewResponse)
def submit_review(
    review_in: schemas.ReviewCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Verify product exists
    product = db.query(models.Product).filter(models.Product.id == review_in.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    # Check if user has purchased the product
    purchased = db.query(models.Order).join(models.OrderItem).filter(
        models.Order.user_id == current_user.id,
        models.OrderItem.product_id == review_in.product_id,
        models.Order.status == "Delivered"
    ).first()
    
    if not purchased:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only customers who purchased this product and had it delivered can review it."
        )
        
    # Check if user already reviewed
    existing = db.query(models.Review).filter(
        models.Review.product_id == review_in.product_id,
        models.Review.user_id == current_user.id
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You have already reviewed this product. You can edit your existing review."
        )
        
    db_review = models.Review(
        product_id=review_in.product_id,
        user_id=current_user.id,
        rating=review_in.rating,
        comment=review_in.comment
    )
    db.add(db_review)
    db.commit()
    db.refresh(db_review)
    
    return db.query(models.Review).options(
        joinedload(models.Review.user)
    ).filter(models.Review.id == db_review.id).first()

@router.put("/{review_id}", response_model=schemas.ReviewResponse)
def edit_review(
    review_id: int,
    review_in: schemas.ReviewUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
        
    if review.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to edit this review"
        )
        
    if review_in.rating is not None:
        review.rating = review_in.rating
    if review_in.comment is not None:
        review.comment = review_in.comment
        
    db.commit()
    db.refresh(review)
    return db.query(models.Review).options(joinedload(models.Review.user)).filter(models.Review.id == review.id).first()

@router.delete("/{review_id}")
def delete_review(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
        
    if review.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to delete this review"
        )
        
    db.delete(review)
    db.commit()
    return {"message": "Review deleted successfully"}

# ----------------- ADMIN ROUTES -----------------

@router.get("", response_model=List[schemas.ReviewResponse])
def list_all_reviews(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    return db.query(models.Review).options(
        joinedload(models.Review.user),
        joinedload(models.Review.product)
    ).order_by(models.Review.created_at.desc()).all()

@router.put("/{review_id}/hide", response_model=schemas.ReviewResponse)
def toggle_hide_review(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
        
    review.is_hidden = not review.is_hidden
    db.commit()
    db.refresh(review)
    return db.query(models.Review).options(
        joinedload(models.Review.user),
        joinedload(models.Review.product)
    ).filter(models.Review.id == review.id).first()

@router.delete("/{review_id}/admin")
def admin_delete_review(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
        
    db.delete(review)
    db.commit()
    return {"message": "Review permanently deleted by admin"}
