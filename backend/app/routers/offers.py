import os
import time
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from ..database import get_db
from .. import models, schemas, security
from ..config import settings

router = APIRouter(prefix="/offers", tags=["Offers"])

@router.get("", response_model=List[schemas.OfferResponse])
def get_offers(
    all_status: bool = False,  # If true, show inactive offers too (for admin)
    db: Session = Depends(get_db)
):
    query = db.query(models.Offer)
    if not all_status:
        now = datetime.utcnow()
        query = query.filter(models.Offer.is_active == True).filter(
            (models.Offer.start_date == None) | (models.Offer.start_date <= now)
        ).filter(
            (models.Offer.end_date == None) | (models.Offer.end_date >= now)
        )
    return query.order_by(models.Offer.created_at.desc()).all()


@router.get("/{offer_id}", response_model=schemas.OfferResponse)
def get_offer(offer_id: int, db: Session = Depends(get_db)):
    offer = db.query(models.Offer).filter(models.Offer.id == offer_id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
    return offer


@router.post("", response_model=schemas.OfferResponse)
def create_offer(
    offer_in: schemas.OfferCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    if offer_in.coupon_code:
        existing = db.query(models.Offer).filter(models.Offer.coupon_code == offer_in.coupon_code).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Coupon code already exists"
            )
            
    offer = models.Offer(
        title=offer_in.title,
        description=offer_in.description,
        discount_percentage=offer_in.discount_percentage,
        coupon_code=offer_in.coupon_code,
        min_purchase_amount=offer_in.min_purchase_amount,
        is_active=offer_in.is_active,
        start_date=offer_in.start_date,
        end_date=offer_in.end_date,
        image_url=offer_in.image_url
    )
    db.add(offer)
    db.commit()
    db.refresh(offer)
    return offer


@router.put("/{offer_id}", response_model=schemas.OfferResponse)
def update_offer(
    offer_id: int,
    offer_in: schemas.OfferUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    offer = db.query(models.Offer).filter(models.Offer.id == offer_id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
        
    if offer_in.coupon_code is not None and offer_in.coupon_code != offer.coupon_code:
        existing = db.query(models.Offer).filter(models.Offer.coupon_code == offer_in.coupon_code).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Coupon code already exists"
            )
            
    update_data = offer_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(offer, field, value)
        
    db.commit()
    db.refresh(offer)
    return offer


@router.delete("/{offer_id}")
def delete_offer(
    offer_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    offer = db.query(models.Offer).filter(models.Offer.id == offer_id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
        
    db.delete(offer)
    db.commit()
    return {"message": "Offer deleted successfully"}


@router.post("/{offer_id}/upload-image", response_model=schemas.OfferResponse)
async def upload_offer_image(
    offer_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    offer = db.query(models.Offer).filter(models.Offer.id == offer_id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
        
    # Ensure directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    
    # Generate clean name
    file_ext = os.path.splitext(file.filename)[1]
    filename = f"offer_{offer_id}_{int(time.time())}{file_ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, filename)
    
    # Write to file
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)
        
    offer.image_url = f"/uploads/{filename}"
    db.commit()
    db.refresh(offer)
    return offer
