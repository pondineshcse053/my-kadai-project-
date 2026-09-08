from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from datetime import datetime
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/pos", tags=["POS"])

@router.get("/products", response_model=List[schemas.ProductResponse])
def get_pos_products(
    query: Optional[str] = None,
    category_id: Optional[int] = None,
    branch_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    """
    Search and list products for POS counter.
    Supports barcode lookup, name searching, and branch stock reflection.
    """
    db_query = db.query(models.Product).options(
        joinedload(models.Product.category)
    ).filter(models.Product.status == "active")

    if query:
        search_term = query.strip()
        db_query = db_query.filter(
            (models.Product.barcode == search_term) |
            (models.Product.qr_code == search_term) |
            (models.Product.name.ilike(f"%{search_term}%"))
        )

    if category_id:
        db_query = db_query.filter(models.Product.category_id == category_id)

    prods = db_query.order_by(models.Product.name.asc()).limit(100).all()

    # If branch_id specified and not Main Branch, populate stock_quantity with branch inventory
    if branch_id and branch_id != 1:
        for p in prods:
            b_inv = db.query(models.BranchInventory).filter(
                models.BranchInventory.branch_id == branch_id,
                models.BranchInventory.product_id == p.id
            ).first()
            if b_inv:
                p.stock_quantity = b_inv.stock_quantity
            else:
                p.stock_quantity = 0

    return prods


@router.post("/sale", response_model=schemas.POSSaleResponse)
def create_pos_sale(
    sale_in: schemas.POSSaleCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    """
    Process POS sale transaction at physical store counter.
    - Validates product stock and prevents selling expired goods.
    - Decreases branch inventory & master inventory atomically.
    - Executes FEFO (First-Expire-First-Out) batch deduction.
    - Enforces Customer Credit (Udhar) limits if credit sale.
    - Logs StockMovement records for each item sold.
    - Generates Order, OrderItems, and Invoice with unique receipt number.
    - Handles Cash tender change calculation.
    """
    if not sale_in.items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot complete sale with an empty item list."
        )

    today_str = datetime.utcnow().date().isoformat()
    active_branch_id = sale_in.branch_id or 1

    # 1. Validate all products, stock, and expiry
    product_map = {}
    for item in sale_in.items:
        prod = db.query(models.Product).filter(models.Product.id == item.product_id).first()
        if not prod:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product with ID {item.product_id} not found."
            )
        if prod.status != "active":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Product '{prod.name}' is inactive and cannot be sold."
            )
        if prod.expiry_date and prod.expiry_date < today_str:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Product '{prod.name}' is expired (Expired on: {prod.expiry_date}) and cannot be sold."
            )

        # Check stock in target branch
        if active_branch_id == 1:
            available_stock = prod.stock_quantity
        else:
            b_inv = db.query(models.BranchInventory).filter(
                models.BranchInventory.branch_id == active_branch_id,
                models.BranchInventory.product_id == prod.id
            ).first()
            available_stock = b_inv.stock_quantity if b_inv else 0

        if available_stock < item.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{prod.name}'. Available: {available_stock}, Requested: {item.quantity}"
            )
        product_map[item.product_id] = prod

    # 2. Customer Credit (Udhar) validation
    credit_account = None
    if sale_in.payment_method == "Credit":
        if sale_in.customer_credit_account_id:
            credit_account = db.query(models.CustomerCreditAccount).filter(
                models.CustomerCreditAccount.id == sale_in.customer_credit_account_id
            ).first()
        elif sale_in.customer_phone:
            credit_account = db.query(models.CustomerCreditAccount).filter(
                models.CustomerCreditAccount.customer_phone == sale_in.customer_phone
            ).first()

        if not credit_account:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Customer Credit account not found. Please register customer in Credit Management first."
            )

        if credit_account.status != "active":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Customer credit account for '{credit_account.customer_name}' is {credit_account.status}."
            )

        new_total_due = credit_account.current_due + sale_in.final_amount
        if new_total_due > credit_account.credit_limit:
            available_cr = max(0.0, credit_account.credit_limit - credit_account.current_due)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Credit limit exceeded! Customer credit limit is ₹{credit_account.credit_limit:.2f}, current due is ₹{credit_account.current_due:.2f} (Available credit: ₹{available_cr:.2f})."
            )

    # 3. Verify coupon code if applied
    coupon_obj = None
    if sale_in.coupon_code:
        coupon_obj = db.query(models.Coupon).filter(
            models.Coupon.code == sale_in.coupon_code.upper()
        ).first()
        if coupon_obj and coupon_obj.is_active:
            coupon_obj.used_count += 1

    # 4. Create POS Order record
    order = models.Order(
        user_id=current_user.id,
        total_amount=sale_in.subtotal,
        discount_amount=sale_in.discount_amount,
        final_amount=sale_in.final_amount,
        status="Delivered",
        payment_status="Pending" if sale_in.payment_method == "Credit" else "Paid",
        shipping_address="Store Counter (POS)",
        phone=sale_in.customer_phone or "Store Counter",
        coupon_code=sale_in.coupon_code.upper() if sale_in.coupon_code else None,
        coupon_discount=sale_in.discount_amount,
        delivery_charge=sale_in.delivery_charge,
        tax_amount=sale_in.tax_amount,
        estimated_delivery_time="Immediate (Counter POS)",
        pincode="STORE-POS",
        order_type="pos",
        payment_method=sale_in.payment_method,
        customer_name=sale_in.customer_name or "Walk-in Customer",
        customer_phone=sale_in.customer_phone,
        notes=sale_in.notes,
        branch_id=active_branch_id,
        credit_account_id=credit_account.id if credit_account else None,
        created_at=datetime.utcnow()
    )
    db.add(order)
    db.flush()

    # Update customer credit due if credit sale
    if credit_account:
        credit_account.current_due += sale_in.final_amount

    # 5. Generate unique Invoice
    invoice_number = f"POS-{datetime.utcnow().strftime('%Y%m%d')}-{order.id:04d}"
    invoice = models.Invoice(
        invoice_number=invoice_number,
        order_id=order.id,
        created_at=datetime.utcnow()
    )
    db.add(invoice)

    # 6. Process each item: OrderItem, Branch stock deduction, FEFO batch deduction, StockMovement
    for item in sale_in.items:
        prod = product_map[item.product_id]
        
        # Order Item snapshot
        order_item = models.OrderItem(
            order_id=order.id,
            product_id=prod.id,
            quantity=item.quantity,
            price=item.unit_price,
            cost_price=prod.cost_price or 0.0,
            unit=item.unit or prod.unit
        )
        db.add(order_item)

        # Update Branch inventory
        b_inv = db.query(models.BranchInventory).filter(
            models.BranchInventory.branch_id == active_branch_id,
            models.BranchInventory.product_id == prod.id
        ).first()

        prev_stock = b_inv.stock_quantity if b_inv else prod.stock_quantity
        if b_inv:
            b_inv.stock_quantity = max(0, b_inv.stock_quantity - item.quantity)
            new_stock = b_inv.stock_quantity
        else:
            new_stock = max(0, prod.stock_quantity - item.quantity)

        # Sync master Product stock
        prod.stock_quantity = max(0, prod.stock_quantity - item.quantity)

        # --- FEFO BATCH DEDUCTION (Earliest Expiry First) ---
        batches = db.query(models.InventoryBatch).filter(
            models.InventoryBatch.product_id == prod.id,
            models.InventoryBatch.quantity > 0,
            models.InventoryBatch.status == "active",
            models.InventoryBatch.expiry_date >= today_str
        ).order_by(models.InventoryBatch.expiry_date.asc()).all()

        qty_to_deduct = item.quantity
        for b in batches:
            if qty_to_deduct <= 0:
                break
            deduct_from_batch = min(b.quantity, qty_to_deduct)
            b.quantity -= deduct_from_batch
            if b.quantity == 0:
                b.status = "depleted"
            qty_to_deduct -= deduct_from_batch

        # Record StockMovement log
        stock_mov = models.StockMovement(
            product_id=prod.id,
            quantity=-item.quantity,
            movement_type="Sale",
            previous_stock=prev_stock,
            new_stock=new_stock,
            reference_number=invoice_number,
            reason=f"POS Counter Sale #{order.id} ({sale_in.customer_name or 'Walk-in'}) [{sale_in.payment_method}]",
            user_id=current_user.id,
            created_at=datetime.utcnow()
        )
        db.add(stock_mov)

    # 7. Record coupon usage if applicable
    if coupon_obj:
        usage = models.CouponUsage(
            coupon_id=coupon_obj.id,
            user_id=current_user.id,
            order_id=order.id,
            used_at=datetime.utcnow()
        )
        db.add(usage)

    db.commit()
    db.refresh(order)

    # Calculate change
    change_amount = 0.0
    if sale_in.amount_tendered is not None and sale_in.amount_tendered >= sale_in.final_amount:
        change_amount = round(sale_in.amount_tendered - sale_in.final_amount, 2)

    # Load complete order relationships for response
    complete_order = db.query(models.Order).options(
        joinedload(models.Order.items).joinedload(models.OrderItem.product),
        joinedload(models.Order.user),
        joinedload(models.Order.invoice),
        joinedload(models.Order.branch),
        joinedload(models.Order.credit_account)
    ).filter(models.Order.id == order.id).first()

    return schemas.POSSaleResponse(
        order=complete_order,
        invoice_number=invoice_number,
        change_amount=change_amount,
        items_count=len(sale_in.items)
    )
