from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/settings", tags=["Settings"])

@router.get("", response_model=schemas.SettingsResponse)
def get_settings(db: Session = Depends(get_db)):
    db_settings = db.query(models.Settings).filter(models.Settings.id == 1).first()
    if not db_settings:
        # Create default settings
        db_settings = models.Settings(
            id=1,
            store_name="Nellai Sri Sakthi Store",
            store_logo=None,
            store_phone="+91 99652 26896",
            whatsapp_number="+91 99652 26896",
            store_address="123 Gandhi Road, Adyar, Chennai - 600020",
            default_language="en",
            low_stock_threshold=10,
            delivery_charge=0.0,
            currency="INR",
            business_hours="08:00 AM - 09:00 PM"
        )
        db.add(db_settings)
        db.commit()
        db.refresh(db_settings)
    return db_settings

@router.put("", response_model=schemas.SettingsResponse)
def update_settings(
    settings_in: schemas.SettingsUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    db_settings = db.query(models.Settings).filter(models.Settings.id == 1).first()
    if not db_settings:
        db_settings = models.Settings(id=1)
        db.add(db_settings)
        db.commit()
        db.refresh(db_settings)
        
    update_data = settings_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_settings, field, value)
        
    db.commit()
    db.refresh(db_settings)
    return db_settings
