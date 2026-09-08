from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/notifications", tags=["Notifications"])

@router.get("", response_model=List[schemas.NotificationResponse])
def get_notifications(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    query = db.query(models.Notification)
    if current_user.role == "admin":
        # Admins see admin role notifications and their own direct notifications
        query = query.filter(
            (models.Notification.role == "admin") | 
            (models.Notification.user_id == current_user.id)
        )
    else:
        # Customers see their own direct notifications
        query = query.filter(models.Notification.user_id == current_user.id)
        
    return query.order_by(models.Notification.created_at.desc()).all()

@router.get("/unread-count")
def get_unread_count(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    query = db.query(models.Notification).filter(models.Notification.is_read == False)
    if current_user.role == "admin":
        query = query.filter(
            (models.Notification.role == "admin") | 
            (models.Notification.user_id == current_user.id)
        )
    else:
        query = query.filter(models.Notification.user_id == current_user.id)
        
    count = query.count()
    return {"count": count}

@router.put("/{notification_id}/read", response_model=schemas.NotificationResponse)
def mark_notification_as_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    notification = db.query(models.Notification).filter(
        models.Notification.id == notification_id
    ).first()
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
        
    # Verify authorization
    if current_user.role != "admin" and notification.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this notification."
        )
        
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    return notification

@router.put("/read-all")
def mark_all_notifications_as_read(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    query = db.query(models.Notification).filter(models.Notification.is_read == False)
    if current_user.role == "admin":
        query = query.filter(
            (models.Notification.role == "admin") | 
            (models.Notification.user_id == current_user.id)
        )
    else:
        query = query.filter(models.Notification.user_id == current_user.id)
        
    query.update({"is_read": True}, synchronize_session=False)
    db.commit()
    return {"message": "All notifications marked as read."}
