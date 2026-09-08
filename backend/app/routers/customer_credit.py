from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime
import urllib.parse

from ..database import get_db
from ..models import (
    CustomerCreditAccount, CreditPayment, Order, Settings, User
)
from ..schemas import (
    CustomerCreditAccountCreate, CustomerCreditAccountUpdate, 
    CustomerCreditAccountResponse, CreditPaymentCreate, 
    CreditPaymentResponse, CustomerDueReminderItem
)
from ..security import get_current_admin

router = APIRouter(prefix="/customer-credit", tags=["Customer Credit / Udhar Management"])

def format_account_response(acc: CustomerCreditAccount) -> dict:
    avail_credit = max(0.0, acc.credit_limit - acc.current_due)
    recent_pays = [
        {
            "id": p.id,
            "credit_account_id": p.credit_account_id,
            "amount": p.amount,
            "payment_date": p.payment_date,
            "payment_method": p.payment_method,
            "reference_number": p.reference_number,
            "notes": p.notes,
            "created_at": p.created_at
        }
        for p in acc.payments[-5:]
    ]

    return {
        "id": acc.id,
        "user_id": acc.user_id,
        "customer_name": acc.customer_name,
        "customer_phone": acc.customer_phone,
        "credit_limit": acc.credit_limit,
        "current_due": acc.current_due,
        "available_credit": round(avail_credit, 2),
        "status": acc.status,
        "notes": acc.notes,
        "created_at": acc.created_at,
        "updated_at": acc.updated_at,
        "recent_payments": recent_pays
    }

@router.get("", response_model=List[CustomerCreditAccountResponse])
def get_credit_accounts(
    search: Optional[str] = Query(None, description="Search by customer name or phone"),
    status_filter: Optional[str] = Query(None, description="Filter by status (active/suspended)"),
    db: Session = Depends(get_db)
):
    query = db.query(CustomerCreditAccount)
    if search:
        s = f"%{search}%"
        query = query.filter((CustomerCreditAccount.customer_name.ilike(s)) | (CustomerCreditAccount.customer_phone.ilike(s)))
    if status_filter:
        query = query.filter(CustomerCreditAccount.status == status_filter)

    accounts = query.order_by(CustomerCreditAccount.current_due.desc(), CustomerCreditAccount.id.asc()).all()
    return [format_account_response(acc) for acc in accounts]

@router.post("", response_model=CustomerCreditAccountResponse, status_code=status.HTTP_201_CREATED)
def create_credit_account(
    acc_in: CustomerCreditAccountCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    # Check if phone number already has a credit account
    existing = db.query(CustomerCreditAccount).filter(
        CustomerCreditAccount.customer_phone == acc_in.customer_phone
    ).first()

    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Credit account already exists for phone number '{acc_in.customer_phone}'."
        )

    # Link user_id if matching user exists
    user_match = None
    if not acc_in.user_id:
        user_match = db.query(User).filter(User.phone == acc_in.customer_phone).first()

    new_acc = CustomerCreditAccount(
        user_id=acc_in.user_id or (user_match.id if user_match else None),
        customer_name=acc_in.customer_name,
        customer_phone=acc_in.customer_phone,
        credit_limit=acc_in.credit_limit,
        current_due=0.0,
        status="active",
        notes=acc_in.notes
    )
    db.add(new_acc)
    db.commit()
    db.refresh(new_acc)

    return format_account_response(new_acc)

@router.get("/due-reminders", response_model=List[CustomerDueReminderItem])
def get_due_reminders(
    db: Session = Depends(get_db)
):
    settings = db.query(Settings).first()
    store_name = settings.store_name if settings else "Maligai Store"

    accounts_with_due = db.query(CustomerCreditAccount).filter(
        CustomerCreditAccount.current_due > 0,
        CustomerCreditAccount.status == "active"
    ).order_by(CustomerCreditAccount.current_due.desc()).all()

    reminders = []
    for acc in accounts_with_due:
        # Calculate days since last credit order
        last_order = db.query(Order).filter(
            Order.credit_account_id == acc.id
        ).order_by(Order.id.desc()).first()

        days_overdue = 0
        if last_order and last_order.created_at:
            days_overdue = (datetime.utcnow() - last_order.created_at).days

        msg = (
            f"Dear {acc.customer_name}, your pending credit balance at {store_name} "
            f"is ₹{acc.current_due:.2f}. Kindly make the payment at your earliest convenience. "
            f"Thank you for your valued patronage!"
        )
        encoded_msg = urllib.parse.quote(msg)
        # Clean phone number (strip non-digits, ensure country code)
        clean_phone = "".join(filter(str.isdigit, acc.customer_phone))
        if len(clean_phone) == 10:
            clean_phone = f"91{clean_phone}"

        wa_url = f"https://wa.me/{clean_phone}?text={encoded_msg}"

        reminders.append({
            "account_id": acc.id,
            "customer_name": acc.customer_name,
            "customer_phone": acc.customer_phone,
            "current_due": acc.current_due,
            "credit_limit": acc.credit_limit,
            "days_overdue": days_overdue,
            "whatsapp_message": msg,
            "whatsapp_url": wa_url
        })

    return reminders

@router.get("/{id}", response_model=CustomerCreditAccountResponse)
def get_credit_account_details(
    id: int,
    db: Session = Depends(get_db)
):
    acc = db.query(CustomerCreditAccount).filter(CustomerCreditAccount.id == id).first()
    if not acc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer credit account not found.")

    return format_account_response(acc)

@router.put("/{id}", response_model=CustomerCreditAccountResponse)
def update_credit_account(
    id: int,
    acc_in: CustomerCreditAccountUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    acc = db.query(CustomerCreditAccount).filter(CustomerCreditAccount.id == id).first()
    if not acc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer credit account not found.")

    if acc_in.credit_limit is not None:
        if acc_in.credit_limit < acc.current_due:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Credit limit (₹{acc_in.credit_limit:.2f}) cannot be less than current outstanding due (₹{acc.current_due:.2f})."
            )
        acc.credit_limit = acc_in.credit_limit

    if acc_in.status is not None:
        acc.status = acc_in.status
    if acc_in.notes is not None:
        acc.notes = acc_in.notes

    db.commit()
    db.refresh(acc)

    return format_account_response(acc)

@router.post("/{id}/payments", response_model=CreditPaymentResponse, status_code=status.HTTP_201_CREATED)
def record_credit_payment(
    id: int,
    payment_in: CreditPaymentCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    acc = db.query(CustomerCreditAccount).filter(CustomerCreditAccount.id == id).first()
    if not acc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer credit account not found.")

    if payment_in.amount <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment amount must be greater than 0."
        )

    if payment_in.amount > acc.current_due:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Payment amount (₹{payment_in.amount:.2f}) exceeds current outstanding due (₹{acc.current_due:.2f})."
        )

    # Record payment transaction
    new_payment = CreditPayment(
        credit_account_id=acc.id,
        amount=payment_in.amount,
        payment_date=datetime.utcnow(),
        payment_method=payment_in.payment_method,
        reference_number=payment_in.reference_number,
        notes=payment_in.notes,
        created_at=datetime.utcnow()
    )
    db.add(new_payment)

    # Decrement customer current due balance
    acc.current_due = max(0.0, acc.current_due - payment_in.amount)
    db.commit()
    db.refresh(new_payment)

    return {
        "id": new_payment.id,
        "credit_account_id": new_payment.credit_account_id,
        "amount": new_payment.amount,
        "payment_date": new_payment.payment_date,
        "payment_method": new_payment.payment_method,
        "reference_number": new_payment.reference_number,
        "notes": new_payment.notes,
        "created_at": new_payment.created_at
    }
