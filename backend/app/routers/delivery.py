from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/delivery", tags=["Delivery Management"])

# ----------------- CUSTOMER ADDRESSES -----------------

@router.get("/addresses", response_model=List[schemas.DeliveryAddressResponse])
def get_delivery_addresses(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    return db.query(models.DeliveryAddress).filter(
        models.DeliveryAddress.user_id == current_user.id
    ).order_by(models.DeliveryAddress.is_default.desc(), models.DeliveryAddress.created_at.desc()).all()

@router.post("/addresses", response_model=schemas.DeliveryAddressResponse)
def create_delivery_address(
    address_in: schemas.DeliveryAddressCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # If is_default is true, set all other user addresses to not default
    if address_in.is_default:
        db.query(models.DeliveryAddress).filter(
            models.DeliveryAddress.user_id == current_user.id
        ).update({"is_default": False})
        
    db_address = models.DeliveryAddress(
        user_id=current_user.id,
        name=address_in.name,
        phone=address_in.phone,
        address_line1=address_in.address_line1,
        address_line2=address_in.address_line2,
        city=address_in.city,
        state=address_in.state,
        pincode=address_in.pincode,
        is_default=address_in.is_default
    )
    db.add(db_address)
    db.commit()
    db.refresh(db_address)
    return db_address

@router.put("/addresses/{address_id}", response_model=schemas.DeliveryAddressResponse)
def update_delivery_address(
    address_id: int,
    address_in: schemas.DeliveryAddressUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    db_address = db.query(models.DeliveryAddress).filter(
        models.DeliveryAddress.id == address_id,
        models.DeliveryAddress.user_id == current_user.id
    ).first()
    
    if not db_address:
        raise HTTPException(status_code=404, detail="Address not found")
        
    update_data = address_in.model_dump(exclude_unset=True)
    
    if update_data.get("is_default"):
        # Reset all other default addresses for user
        db.query(models.DeliveryAddress).filter(
            models.DeliveryAddress.user_id == current_user.id
        ).update({"is_default": False})
        
    for field, value in update_data.items():
        setattr(db_address, field, value)
        
    db.commit()
    db.refresh(db_address)
    return db_address

@router.delete("/addresses/{address_id}")
def delete_delivery_address(
    address_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    db_address = db.query(models.DeliveryAddress).filter(
        models.DeliveryAddress.id == address_id,
        models.DeliveryAddress.user_id == current_user.id
    ).first()
    
    if not db_address:
        raise HTTPException(status_code=404, detail="Address not found")
        
    db.delete(db_address)
    db.commit()
    return {"message": "Address deleted successfully"}

# ----------------- ADMIN AREAS & PINCODES -----------------

@router.get("/areas", response_model=List[schemas.DeliveryAreaResponse])
def get_delivery_areas(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    return db.query(models.DeliveryArea).order_by(models.DeliveryArea.pincode.asc()).all()

@router.post("/areas", response_model=schemas.DeliveryAreaResponse)
def create_delivery_area(
    area_in: schemas.DeliveryAreaCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    existing = db.query(models.DeliveryArea).filter(models.DeliveryArea.pincode == area_in.pincode).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Delivery configurations for pincode '{area_in.pincode}' already exists."
        )
        
    db_area = models.DeliveryArea(
        pincode=area_in.pincode,
        area_name=area_in.area_name,
        delivery_charge=area_in.delivery_charge,
        estimated_delivery_time=area_in.estimated_delivery_time,
        is_available=area_in.is_available
    )
    db.add(db_area)
    db.commit()
    db.refresh(db_area)
    return db_area

@router.put("/areas/{area_id}", response_model=schemas.DeliveryAreaResponse)
def update_delivery_area(
    area_id: int,
    area_in: schemas.DeliveryAreaBase,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    db_area = db.query(models.DeliveryArea).filter(models.DeliveryArea.id == area_id).first()
    if not db_area:
        raise HTTPException(status_code=404, detail="Delivery area not found")
        
    # Check if pincode is changing and unique
    if area_in.pincode != db_area.pincode:
        existing = db.query(models.DeliveryArea).filter(
            models.DeliveryArea.pincode == area_in.pincode,
            models.DeliveryArea.id != area_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Pincode '{area_in.pincode}' is already configured."
            )
            
    db_area.pincode = area_in.pincode
    db_area.area_name = area_in.area_name
    db_area.delivery_charge = area_in.delivery_charge
    db_area.estimated_delivery_time = area_in.estimated_delivery_time
    db_area.is_available = area_in.is_available
    
    db.commit()
    db.refresh(db_area)
    return db_area

@router.delete("/areas/{area_id}")
def delete_delivery_area(
    area_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    db_area = db.query(models.DeliveryArea).filter(models.DeliveryArea.id == area_id).first()
    if not db_area:
        raise HTTPException(status_code=404, detail="Delivery area not found")
    db.delete(db_area)
    db.commit()
    return {"message": "Delivery area deleted successfully"}

# ----------------- PINCODE VALIDATION (PUBLIC/CUSTOMER) -----------------

@router.get("/areas/validate/{pincode}", response_model=schemas.DeliveryAreaResponse)
def validate_pincode(pincode: str, db: Session = Depends(get_db)):
    area = db.query(models.DeliveryArea).filter(
        models.DeliveryArea.pincode == pincode,
        models.DeliveryArea.is_available == True
    ).first()
    
    if not area:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sorry, delivery is not available for this pincode."
        )
    return area
