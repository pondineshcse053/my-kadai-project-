import os
import time
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Request
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from jose import jwt
from ..database import get_db
from .. import models, schemas, security
from ..config import settings

router = APIRouter(prefix="/products", tags=["Products"])

def is_admin_request(request: Request, db: Session) -> bool:
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return False
    token = auth_header.split(" ")[1]
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        email = payload.get("sub")
        if email:
            user = db.query(models.User).filter(models.User.email == email).first()
            return user is not None and user.role == "admin"
    except Exception:
        pass
    return False

@router.get("", response_model=List[schemas.ProductResponse])
def get_products(
    request: Request,
    category_id: Optional[int] = None,
    search: Optional[str] = None,
    all_status: bool = False,  # If true, show inactive products (for admin)
    db: Session = Depends(get_db)
):
    query = db.query(models.Product).options(joinedload(models.Product.category))
    
    if not all_status:
        query = query.filter(models.Product.status == "active")
        
    if category_id is not None:
        query = query.filter(models.Product.category_id == category_id)
        
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (models.Product.name.like(search_filter)) | 
            (models.Product.description.like(search_filter))
        )
        
    products = query.order_by(models.Product.name.asc()).all()
    
    is_admin = is_admin_request(request, db)
    results = []
    for p in products:
        p_resp = schemas.ProductResponse.model_validate(p)
        if not is_admin:
            p_resp.cost_price = 0.0
        results.append(p_resp)
            
    return results


@router.get("/scan/{code}", response_model=schemas.ProductResponse)
def scan_product(code: str, request: Request, db: Session = Depends(get_db)):
    product = db.query(models.Product).options(joinedload(models.Product.category)).filter(
        (models.Product.barcode == code) |
        (models.Product.qr_code == code)
    ).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found with this barcode or QR code")
        
    p_resp = schemas.ProductResponse.model_validate(product)
    if not is_admin_request(request, db):
        p_resp.cost_price = 0.0
        
    return p_resp


@router.get("/{product_id}", response_model=schemas.ProductResponse)
def get_product(product_id: int, request: Request, db: Session = Depends(get_db)):
    product = db.query(models.Product).options(joinedload(models.Product.category)).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    p_resp = schemas.ProductResponse.model_validate(product)
    if not is_admin_request(request, db):
        p_resp.cost_price = 0.0
        
    return p_resp


@router.post("", response_model=schemas.ProductResponse)
def create_product(
    product_in: schemas.ProductCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    # Verify category exists
    category = db.query(models.Category).filter(models.Category.id == product_in.category_id).first()
    if not category:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Specified category does not exist"
        )
        
    # Expiry validation
    if product_in.expiry_date and product_in.manufacturing_date:
        if product_in.expiry_date < product_in.manufacturing_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Expiry date cannot be earlier than manufacturing date"
            )
            
    # Barcode uniqueness
    if product_in.barcode:
        existing_barcode = db.query(models.Product).filter(models.Product.barcode == product_in.barcode).first()
        if existing_barcode:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Barcode must be unique"
            )
            
    # QR uniqueness
    if product_in.qr_code:
        existing_qr = db.query(models.Product).filter(models.Product.qr_code == product_in.qr_code).first()
        if existing_qr:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Product QR identifier must be unique"
            )

    product = models.Product(
        name=product_in.name,
        name_ta=product_in.name_ta,
        brand=product_in.brand,
        description=product_in.description,
        price=product_in.price,
        cost_price=product_in.cost_price if product_in.cost_price is not None else 0.0,
        discount_price=product_in.discount_price,
        stock_quantity=product_in.stock_quantity,
        unit=product_in.unit,
        status=product_in.status,
        category_id=product_in.category_id,
        image_url=product_in.image_url,
        manufacturing_date=product_in.manufacturing_date,
        expiry_date=product_in.expiry_date,
        minimum_stock=product_in.minimum_stock if product_in.minimum_stock is not None else 10,
        barcode=product_in.barcode,
        qr_code=product_in.qr_code
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    
    # Reload with category relationship loaded
    return db.query(models.Product).options(joinedload(models.Product.category)).filter(models.Product.id == product.id).first()


@router.put("/{product_id}", response_model=schemas.ProductResponse)
def update_product(
    product_id: int,
    product_in: schemas.ProductUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    # Expiry validation
    mfg_date = product_in.manufacturing_date if product_in.manufacturing_date is not None else product.manufacturing_date
    exp_date = product_in.expiry_date if product_in.expiry_date is not None else product.expiry_date
    if mfg_date and exp_date:
        if exp_date < mfg_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Expiry date cannot be earlier than manufacturing date"
            )
            
    # Barcode uniqueness
    if product_in.barcode:
        existing_barcode = db.query(models.Product).filter(
            models.Product.barcode == product_in.barcode,
            models.Product.id != product_id
        ).first()
        if existing_barcode:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Barcode must be unique"
            )
            
    # QR uniqueness
    if product_in.qr_code:
        existing_qr = db.query(models.Product).filter(
            models.Product.qr_code == product_in.qr_code,
            models.Product.id != product_id
        ).first()
        if existing_qr:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Product QR identifier must be unique"
            )

    if product_in.category_id is not None:
        category = db.query(models.Category).filter(models.Category.id == product_in.category_id).first()
        if not category:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Specified category does not exist"
            )
        product.category_id = product_in.category_id
        
    # Update fields if provided
    update_data = product_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if field != "category_id":
            setattr(product, field, value)
            
    db.commit()
    db.refresh(product)
    
    return db.query(models.Product).options(joinedload(models.Product.category)).filter(models.Product.id == product.id).first()


@router.delete("/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    db.delete(product)
    db.commit()
    return {"message": "Product deleted successfully"}


@router.post("/{product_id}/upload-image", response_model=schemas.ProductResponse)
async def upload_product_image(
    product_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    product = db.query(models.Product).filter(models.Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    # Ensure directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    
    # Generate clean name
    file_ext = os.path.splitext(file.filename)[1]
    filename = f"product_{product_id}_{int(time.time())}{file_ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, filename)
    
    # Write to file
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)
        
    product.image_url = f"/uploads/{filename}"
    db.commit()
    db.refresh(product)
    
    return db.query(models.Product).options(joinedload(models.Product.category)).filter(models.Product.id == product.id).first()
