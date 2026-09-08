import os
import time
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import List, Optional
from ..database import get_db
from .. import models, schemas, security
from ..config import settings

router = APIRouter(prefix="/categories", tags=["Categories"])

@router.get("", response_model=List[schemas.CategoryResponse])
def get_categories(
    all_status: bool = False,  # If true, return inactive categories too (for admin)
    db: Session = Depends(get_db)
):
    query = db.query(models.Category)
    if not all_status:
        query = query.filter(models.Category.is_active == True)
    return query.order_by(models.Category.display_order.asc(), models.Category.name.asc()).all()


@router.get("/{category_id}", response_model=schemas.CategoryResponse)
def get_category(category_id: int, db: Session = Depends(get_db)):
    category = db.query(models.Category).filter(models.Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    return category


@router.post("", response_model=schemas.CategoryResponse)
def create_category(
    category_in: schemas.CategoryCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    # Check duplicate name
    existing = db.query(models.Category).filter(models.Category.name == category_in.name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Category name already exists"
        )
    
    category = models.Category(
        name=category_in.name,
        description=category_in.description,
        display_order=category_in.display_order,
        is_active=category_in.is_active,
        image_url=category_in.image_url
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.put("/{category_id}", response_model=schemas.CategoryResponse)
def update_category(
    category_id: int,
    category_in: schemas.CategoryUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    category = db.query(models.Category).filter(models.Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    if category_in.name is not None and category_in.name != category.name:
        existing = db.query(models.Category).filter(models.Category.name == category_in.name).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Category name already exists"
            )
        category.name = category_in.name
        
    if category_in.description is not None:
        category.description = category_in.description
    if category_in.display_order is not None:
        category.display_order = category_in.display_order
    if category_in.is_active is not None:
        category.is_active = category_in.is_active
    if category_in.image_url is not None:
        category.image_url = category_in.image_url
        
    db.commit()
    db.refresh(category)
    return category


@router.delete("/{category_id}")
def delete_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    category = db.query(models.Category).filter(models.Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Cascade deletion will delete products under this category automatically
    db.delete(category)
    db.commit()
    return {"message": "Category deleted successfully"}


@router.post("/{category_id}/upload-image", response_model=schemas.CategoryResponse)
async def upload_category_image(
    category_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    category = db.query(models.Category).filter(models.Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Ensure directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    
    # Generate clean name
    file_ext = os.path.splitext(file.filename)[1]
    filename = f"category_{category_id}_{int(time.time())}{file_ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, filename)
    
    # Write to file
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)
        
    category.image_url = f"/uploads/{filename}"
    db.commit()
    db.refresh(category)
    return category
