from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from datetime import datetime
from ..database import get_db
from .. import models, schemas, security

router = APIRouter(prefix="/orders", tags=["Orders"])

def create_notification(db: Session, user_id: Optional[int], role: Optional[str], title: str, message: str, type: str):
    db_notification = models.Notification(
        user_id=user_id,
        role=role,
        title=title,
        message=message,
        type=type,
        is_read=False
    )
    db.add(db_notification)
    db.commit()

@router.get("", response_model=List[schemas.OrderResponse])
def get_orders(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    query = db.query(models.Order).options(
        joinedload(models.Order.items).joinedload(models.OrderItem.product),
        joinedload(models.Order.user)
    )
    
    if current_user.role != "admin":
        # Customer only sees their own orders
        query = query.filter(models.Order.user_id == current_user.id)
        
    return query.order_by(models.Order.created_at.desc()).all()


@router.get("/{order_id}", response_model=schemas.OrderResponse)
def get_order_by_id(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    order = db.query(models.Order).options(
        joinedload(models.Order.items).joinedload(models.OrderItem.product),
        joinedload(models.Order.user)
    ).filter(models.Order.id == order_id).first()
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    if current_user.role != "admin" and order.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to view this order")
        
    return order


@router.post("", response_model=schemas.OrderResponse)
def place_order(
    order_in: schemas.OrderCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Fetch active cart items
    cart_items = db.query(models.Cart)\
        .options(joinedload(models.Cart.product))\
        .filter(models.Cart.user_id == current_user.id)\
        .all()
        
    if not cart_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your cart is empty. Cannot place an order."
        )
        
    # Pincode validation & delivery charge setup
    delivery_charge = 0.0
    estimated_delivery_time = "1-2 days"
    
    # Load default settings
    db_settings = db.query(models.Settings).filter(models.Settings.id == 1).first()
    default_delivery_charge = db_settings.delivery_charge if db_settings else 0.0
    
    if order_in.pincode:
        # Check delivery availability in DeliveryArea
        area = db.query(models.DeliveryArea).filter(
            models.DeliveryArea.pincode == order_in.pincode,
            models.DeliveryArea.is_available == True
        ).first()
        
        if not area:
            # If delivery areas are configured, block checkout for non-configured locations
            has_configured_areas = db.query(models.DeliveryArea).count() > 0
            if has_configured_areas:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Sorry, delivery is not available for this pincode: {order_in.pincode}."
                )
            else:
                delivery_charge = default_delivery_charge
        else:
            delivery_charge = area.delivery_charge
            estimated_delivery_time = area.estimated_delivery_time
    else:
        delivery_charge = default_delivery_charge

    # Verify stock and calculate subtotal
    subtotal = 0.0
    today_str = datetime.now().date().isoformat()
    for item in cart_items:
        product = item.product
        if not product or product.status != "active":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Product '{product.name}' is no longer active."
            )
        if product.expiry_date and product.expiry_date < today_str:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Product '{product.name}' has expired and cannot be purchased."
            )
        if product.stock_quantity < item.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{product.name}'. Available: {product.stock_quantity}, Requested: {item.quantity}"
            )
        # Determine actual price (use discount_price if available)
        actual_price = product.discount_price if product.discount_price is not None else product.price
        subtotal += actual_price * item.quantity

    # Calculate coupon discounts
    discount = 0.0
    coupon = None
    if order_in.coupon_code:
        coupon = db.query(models.Coupon).filter(
            models.Coupon.code == order_in.coupon_code.upper()
        ).first()
        
        if not coupon:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid coupon code."
            )
            
        if not coupon.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This coupon is no longer active."
            )
            
        now = datetime.utcnow()
        if coupon.start_date and coupon.start_date > now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This coupon is not active yet."
            )
        if coupon.expiry_date and coupon.expiry_date < now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This coupon has expired."
            )
            
        if subtotal < coupon.min_order_amount:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Minimum purchase amount for this coupon is ₹{coupon.min_order_amount}."
            )
            
        if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This coupon has reached its usage limit."
            )
            
        # Check if user has already used this coupon
        already_used = db.query(models.CouponUsage).filter(
            models.CouponUsage.coupon_id == coupon.id,
            models.CouponUsage.user_id == current_user.id
        ).first()
        if already_used:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You have already used this coupon code."
            )
            
        if coupon.discount_type == "percentage":
            discount = (subtotal * coupon.percentage_discount) / 100.0
            if coupon.max_discount > 0 and discount > coupon.max_discount:
                discount = coupon.max_discount
        else:
            discount = coupon.fixed_amount_discount
            
        discount = min(discount, subtotal)

    final_total = max(subtotal - discount, 0.0) + delivery_charge

    # Create Order
    db_order = models.Order(
        user_id=current_user.id,
        total_amount=subtotal,
        discount_amount=discount,
        final_amount=final_total,
        status="Pending",
        payment_status="Pending",
        shipping_address=order_in.shipping_address,
        phone=order_in.phone,
        coupon_code=coupon.code if coupon else None,
        coupon_discount=discount,
        delivery_charge=delivery_charge,
        estimated_delivery_time=estimated_delivery_time,
        pincode=order_in.pincode
    )
    db.add(db_order)
    db.commit()
    db.refresh(db_order)

    # Increment coupon used count and record coupon usage
    if coupon:
        coupon.used_count += 1
        db_usage = models.CouponUsage(
            coupon_id=coupon.id,
            user_id=current_user.id,
            order_id=db_order.id
        )
        db.add(db_usage)

    # Generate professional invoice
    invoice_number = f"INV-{datetime.utcnow().strftime('%Y%m%d')}-{db_order.id:04d}"
    db_invoice = models.Invoice(
        invoice_number=invoice_number,
        order_id=db_order.id
    )
    db.add(db_invoice)

    # Create OrderItems, deduct stock, and trigger stock alerts
    for item in cart_items:
        product = item.product
        actual_price = product.discount_price if product.discount_price is not None else product.price
        
        # Deduct stock and log stock movement
        previous_stock = product.stock_quantity
        product.stock_quantity -= item.quantity
        new_stock = product.stock_quantity
        
        db_movement = models.StockMovement(
            product_id=product.id,
            quantity=-item.quantity,
            movement_type="Sale",
            previous_stock=previous_stock,
            new_stock=new_stock,
            reference_number=f"ORD{db_order.id}",
            reason=f"Customer order checkout: #ORD{db_order.id}",
            user_id=current_user.id
        )
        db.add(db_movement)
        
        db_item = models.OrderItem(
            order_id=db_order.id,
            product_id=product.id,
            quantity=item.quantity,
            price=actual_price,
            cost_price=product.cost_price,
            unit=product.unit
        )
        db.add(db_item)
        
        # Trigger Low Stock / Out of stock admin notifications
        if product.stock_quantity == 0:
            create_notification(
                db, 
                user_id=None, 
                role="admin", 
                title="Product Out of Stock", 
                message=f"Alert: Product '{product.name}' is now out of stock.", 
                type="out_of_stock"
            )
        elif product.stock_quantity < product.minimum_stock:
            create_notification(
                db, 
                user_id=None, 
                role="admin", 
                title="Low Stock Warning", 
                message=f"Alert: Product '{product.name}' has low stock ({product.stock_quantity} left).", 
                type="low_stock"
            )

    # Clear user's cart
    db.query(models.Cart).filter(models.Cart.user_id == current_user.id).delete()
    db.commit()
    
    # Trigger Order Placed notifications
    create_notification(
        db, 
        user_id=current_user.id, 
        role=None, 
        title="Order Placed Successfully", 
        message=f"Thank you! Your order #ORD{db_order.id} has been placed successfully.", 
        type="order_status"
    )
    create_notification(
        db, 
        user_id=None, 
        role="admin", 
        title="New Order Received", 
        message=f"A new order #ORD{db_order.id} has been placed by {current_user.name}.", 
        type="new_order"
    )
    
    db.commit()
    db.refresh(db_order)

    # Return order with products loaded
    return db.query(models.Order).options(
        joinedload(models.Order.items).joinedload(models.OrderItem.product),
        joinedload(models.Order.user)
    ).filter(models.Order.id == db_order.id).first()


@router.put("/{order_id}/status", response_model=schemas.OrderResponse)
def update_order_status(
    order_id: int,
    status_update: schemas.OrderStatusUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    valid_statuses = ["Pending", "Confirmed", "Packed", "Out for Delivery", "Delivered", "Cancelled", "Returned"]
    if status_update.status not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status. Must be one of {valid_statuses}"
        )
        
    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    old_status = order.status
    order.status = status_update.status
    
    # If delivered, auto-mark payment as Paid
    if status_update.status == "Delivered":
        order.payment_status = "Paid"
        
    # Automatically restore stock if order is cancelled
    if status_update.status == "Cancelled" and old_status != "Cancelled":
        for item in order.items:
            product = db.query(models.Product).filter(models.Product.id == item.product_id).first()
            if product:
                previous_stock = product.stock_quantity
                product.stock_quantity += item.quantity
                db_movement = models.StockMovement(
                    product_id=product.id,
                    quantity=item.quantity,
                    movement_type="Adjustment",
                    previous_stock=previous_stock,
                    new_stock=product.stock_quantity,
                    reference_number=f"ORD{order.id}-CANCEL",
                    reason=f"Restored stock from cancelled order #ORD{order.id}",
                    user_id=current_user.id
                )
                db.add(db_movement)
        
    db.commit()
    
    # Trigger status change notification to customer
    if old_status != status_update.status:
        msg = f"Your order #ORD{order.id} status has been updated to '{status_update.status}'."
        if status_update.status == "Confirmed":
            msg = f"Your order #ORD{order.id} has been confirmed and is being prepared."
        elif status_update.status == "Packed":
            msg = f"Your order #ORD{order.id} has been carefully packed and is ready for shipment."
        elif status_update.status == "Out for Delivery":
            msg = f"Good news! Your order #ORD{order.id} is out for delivery."
        elif status_update.status == "Delivered":
            msg = f"Your order #ORD{order.id} has been delivered. Enjoy your fresh groceries!"
        elif status_update.status == "Cancelled":
            msg = f"Your order #ORD{order.id} has been cancelled."
            
        create_notification(
            db, 
            user_id=order.user_id, 
            role=None, 
            title=f"Order Status: {status_update.status}", 
            message=msg, 
            type="order_status"
        )
        
    return db.query(models.Order).options(
        joinedload(models.Order.items).joinedload(models.OrderItem.product),
        joinedload(models.Order.user)
    ).filter(models.Order.id == order_id).first()


@router.post("/{order_id}/reorder")
def reorder_past_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    # Fetch past order
    order = db.query(models.Order).options(
        joinedload(models.Order.items).joinedload(models.OrderItem.product)
    ).filter(
        models.Order.id == order_id
    ).first()
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    if current_user.role != "admin" and order.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to reorder this order")
        
    added_items = []
    skipped_items = []
    
    today_str = datetime.now().date().isoformat()
    
    for item in order.items:
        product = item.product
        if not product or product.status != "active" or (product.expiry_date and product.expiry_date < today_str):
            skipped_items.append({"name": product.name if product else "Unknown Product", "reason": "Currently unavailable"})
            continue
            
        if product.stock_quantity <= 0:
            skipped_items.append({"name": product.name, "reason": "Out of stock"})
            continue
            
        # Determine quantity to add (cap at available stock)
        qty_to_add = min(item.quantity, product.stock_quantity)
        
        # Check if already in cart
        cart_item = db.query(models.Cart).filter(
            models.Cart.user_id == current_user.id,
            models.Cart.product_id == product.id
        ).first()
        
        if cart_item:
            cart_item.quantity = min(cart_item.quantity + qty_to_add, product.stock_quantity)
        else:
            cart_item = models.Cart(
                user_id=current_user.id,
                product_id=product.id,
                quantity=qty_to_add
            )
            db.add(cart_item)
            
        added_items.append({"name": product.name, "quantity": qty_to_add})
        
    db.commit()
    
    return {
        "message": f"Added {len(added_items)} items to cart.",
        "added_items": added_items,
        "skipped_items": skipped_items
    }


# ----------------- RETURNS MANAGEMENT ENDPOINTS -----------------

@router.post("/{order_id}/returns", response_model=List[schemas.OrderReturnResponse])
def create_order_return(
    order_id: int,
    returns_in: List[schemas.OrderReturnCreate],
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    db_returns = []
    for ret in returns_in:
        # Check if product is in the order
        item = db.query(models.OrderItem).filter(
            models.OrderItem.order_id == order_id,
            models.OrderItem.product_id == ret.product_id
        ).first()
        if not item:
            raise HTTPException(status_code=400, detail=f"Product with ID {ret.product_id} is not part of this order")
            
        # Check if return quantity exceeds ordered quantity
        already_returned = db.query(func.sum(models.OrderReturn.quantity)).filter(
            models.OrderReturn.order_id == order_id,
            models.OrderReturn.product_id == ret.product_id,
            models.OrderReturn.status != "Rejected"
        ).scalar() or 0
        
        if already_returned + ret.quantity > item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Total returned quantity ({already_returned + ret.quantity}) exceeds ordered quantity ({item.quantity}) for product ID {ret.product_id}"
            )
            
        db_return = models.OrderReturn(
            order_id=order_id,
            product_id=ret.product_id,
            quantity=ret.quantity,
            status="Pending",
            refund_status="Pending",
            condition=ret.condition,
            notes=ret.notes
        )
        db.add(db_return)
        db_returns.append(db_return)
        
    db.commit()
    
    return db.query(models.OrderReturn).options(joinedload(models.OrderReturn.product)).filter(models.OrderReturn.order_id == order_id).all()


@router.get("/{order_id}/returns", response_model=List[schemas.OrderReturnResponse])
def get_order_returns(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_user)
):
    return db.query(models.OrderReturn).options(joinedload(models.OrderReturn.product)).filter(models.OrderReturn.order_id == order_id).all()


@router.put("/returns/{return_id}/process", response_model=schemas.OrderReturnResponse)
def process_order_return(
    return_id: int,
    process_in: schemas.OrderReturnProcessRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_admin)
):
    ret = db.query(models.OrderReturn).options(joinedload(models.OrderReturn.product)).filter(models.OrderReturn.id == return_id).first()
    if not ret:
        raise HTTPException(status_code=404, detail="Return record not found")
        
    if ret.status != "Pending":
        raise HTTPException(status_code=400, detail="This return has already been processed")
        
    ret.status = process_in.status
    ret.refund_status = process_in.refund_status
    ret.condition = process_in.condition
    if process_in.notes:
        ret.notes = process_in.notes
        
    if process_in.status == "Approved":
        product = ret.product
        previous_stock = product.stock_quantity
        
        # Increase stock only if restockable
        if process_in.condition == "Restockable":
            product.stock_quantity += ret.quantity
            
        new_stock = product.stock_quantity
        
        # Create stock movement audit record
        movement = models.StockMovement(
            product_id=product.id,
            quantity=ret.quantity if process_in.condition == "Restockable" else 0,
            movement_type="Return",
            previous_stock=previous_stock,
            new_stock=new_stock,
            reference_number=f"RET{ret.id}",
            reason=f"Order return processed: #RET{ret.id} ({process_in.condition})",
            user_id=current_user.id
        )
        db.add(movement)
        
        # Check and update order status to 'Returned' if all items are returned
        order = db.query(models.Order).options(joinedload(models.Order.items)).filter(models.Order.id == ret.order_id).first()
        total_items_ordered = sum(item.quantity for item in order.items)
        total_items_returned = db.query(func.sum(models.OrderReturn.quantity)).filter(
            models.OrderReturn.order_id == ret.order_id,
            models.OrderReturn.status == "Approved"
        ).scalar() or 0
        
        if total_items_returned >= total_items_ordered:
            order.status = "Returned"
            
    db.commit()
    db.refresh(ret)
    return ret
