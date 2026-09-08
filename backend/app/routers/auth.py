from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=schemas.UserResponse)
def register(user_in: schemas.UserCreate, db: Session = Depends(get_db)):
    # Check if user already exists
    user = db.query(models.User).filter(models.User.email == user_in.email).first()
    if user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email already exists."
        )
    
    # Check if this is the first user, and if so, make them admin (or default to role in request)
    # Typically, the first registered user can be admin, but we will seed an admin, so default to customer or request role.
    hashed_pwd = security.get_password_hash(user_in.password)
    db_user = models.User(
        email=user_in.email,
        name=user_in.name,
        hashed_password=hashed_pwd,
        role=user_in.role if user_in.role else "customer",
        phone=user_in.phone,
        address=user_in.address
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    # Trigger Admin Notification
    if db_user.role == "customer":
        try:
            db_notification = models.Notification(
                user_id=None,
                role="admin",
                title="New Customer Registered",
                message=f"A new customer '{db_user.name}' ({db_user.email}) has registered.",
                type="new_customer",
                is_read=False
            )
            db.add(db_notification)
            db.commit()
        except Exception as e:
            print(f"Failed to create new user notification: {e}")
            
    return db_user

from pydantic import BaseModel

class JSONLoginRequest(BaseModel):
    email: str
    password: str

@router.post("/login", response_model=schemas.Token)
def login(login_data: JSONLoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == login_data.email).first()
    if not user or not security.verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token = security.create_access_token(
        subject=user.email, role=user.role, user_id=user.id
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user
    }

@router.get("/me", response_model=schemas.UserResponse)
def read_current_user(current_user: models.User = Depends(security.get_current_user)):
    return current_user
