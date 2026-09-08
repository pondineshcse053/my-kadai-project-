from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="customer")  # "admin" or "customer"
    phone = Column(String, nullable=True)
    address = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    cart_items = relationship("Cart", back_populates="user", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="user", cascade="all, delete-orphan")
    wishlist_items = relationship("Wishlist", back_populates="user", cascade="all, delete-orphan")
    addresses = relationship("DeliveryAddress", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    description = Column(String, nullable=True)
    image_url = Column(String, nullable=True)
    display_order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    products = relationship("Product", back_populates="category", cascade="all, delete-orphan")

    @property
    def product_count(self) -> int:
        return len([p for p in self.products if p.status == "active"])


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    name_ta = Column(String, nullable=True)
    brand = Column(String, nullable=True)
    description = Column(String, nullable=True)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=False)
    image_url = Column(String, nullable=True)
    price = Column(Float, nullable=False)
    cost_price = Column(Float, default=0.0)
    discount_price = Column(Float, nullable=True)
    stock_quantity = Column(Integer, default=0)
    unit = Column(String, nullable=False)  # "kg", "gram", "litre", "packet", "piece"
    status = Column(String, default="active")  # "active" or "inactive"
    manufacturing_date = Column(String, nullable=True)
    expiry_date = Column(String, nullable=True)
    minimum_stock = Column(Integer, default=10)
    barcode = Column(String, unique=True, index=True, nullable=True)
    qr_code = Column(String, unique=True, index=True, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    category = relationship("Category", back_populates="products")
    cart_items = relationship("Cart", back_populates="product", cascade="all, delete-orphan")
    order_items = relationship("OrderItem", back_populates="product")
    reviews = relationship("Review", back_populates="product", cascade="all, delete-orphan")

    @property
    def average_rating(self) -> float:
        ratings = [r.rating for r in self.reviews if not r.is_hidden]
        if not ratings:
            return 0.0
        return round(sum(ratings) / len(ratings), 1)

    @property
    def total_reviews(self) -> int:
        return len([r for r in self.reviews if not r.is_hidden])


class Cart(Base):
    __tablename__ = "cart"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="cart_items")
    product = relationship("Product", back_populates="cart_items")


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    total_amount = Column(Float, nullable=False)
    discount_amount = Column(Float, default=0.0)
    final_amount = Column(Float, nullable=False)
    status = Column(String, default="Pending")  # "Pending", "Confirmed", "Packed", "Out for Delivery", "Delivered"
    payment_status = Column(String, default="Pending")  # "Pending", "Paid"
    shipping_address = Column(String, nullable=False)
    phone = Column(String, nullable=False)
    coupon_code = Column(String, nullable=True)
    coupon_discount = Column(Float, default=0.0)
    delivery_charge = Column(Float, default=0.0)
    tax_amount = Column(Float, default=0.0)
    estimated_delivery_time = Column(String, nullable=True)
    pincode = Column(String, nullable=True)
    order_type = Column(String, default="online")  # "online" or "pos"
    payment_method = Column(String, default="Online")  # "Cash", "UPI", "Card", "Online", "Other", "Credit"
    customer_name = Column(String, nullable=True)
    customer_phone = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=True)
    credit_account_id = Column(Integer, ForeignKey("customer_credit_accounts.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    invoice = relationship("Invoice", back_populates="order", uselist=False, cascade="all, delete-orphan")
    branch = relationship("Branch")
    credit_account = relationship("CustomerCreditAccount")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    price = Column(Float, nullable=False)  # Price snapshot
    cost_price = Column(Float, default=0.0)  # Cost price snapshot
    unit = Column(String, nullable=False)  # Unit snapshot

    order = relationship("Order", back_populates="items")
    product = relationship("Product", back_populates="order_items")


class Offer(Base):
    __tablename__ = "offers"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(String, nullable=True)
    discount_percentage = Column(Float, nullable=False)
    coupon_code = Column(String, unique=True, index=True, nullable=True)
    min_purchase_amount = Column(Float, default=0.0)
    image_url = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    start_date = Column(DateTime, nullable=True)
    end_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class Settings(Base):
    __tablename__ = "settings"

    id = Column(Integer, primary_key=True, default=1)
    store_name = Column(String, default="Nellai Sri Sakthi Store")
    store_logo = Column(String, nullable=True)
    store_phone = Column(String, default="+91 98765 43210")
    whatsapp_number = Column(String, default="+91 98765 43210")
    store_address = Column(String, default="123 Gandhi Road, Adyar, Chennai - 600020")
    default_language = Column(String, default="en")
    low_stock_threshold = Column(Integer, default=10)
    delivery_charge = Column(Float, default=0.0)
    currency = Column(String, default="INR")
    business_hours = Column(String, default="08:00 AM - 09:00 PM")


# ----------------- NEW MODELS FOR UPGRADE -----------------

class Wishlist(Base):
    __tablename__ = "wishlist"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="wishlist_items")
    product = relationship("Product")


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    rating = Column(Integer, nullable=False)  # 1 to 5 stars
    comment = Column(String, nullable=True)
    is_hidden = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    product = relationship("Product", back_populates="reviews")
    user = relationship("User")


class Coupon(Base):
    __tablename__ = "coupons"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String, unique=True, index=True, nullable=False)
    discount_type = Column(String, default="percentage")  # "percentage" or "fixed"
    percentage_discount = Column(Float, default=0.0)
    fixed_amount_discount = Column(Float, default=0.0)
    min_order_amount = Column(Float, default=0.0)
    max_discount = Column(Float, default=0.0)
    start_date = Column(DateTime, nullable=True)
    expiry_date = Column(DateTime, nullable=True)
    usage_limit = Column(Integer, nullable=True)
    used_count = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class CouponUsage(Base):
    __tablename__ = "coupon_usages"

    id = Column(Integer, primary_key=True, index=True)
    coupon_id = Column(Integer, ForeignKey("coupons.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    used_at = Column(DateTime, default=datetime.utcnow)

    coupon = relationship("Coupon")
    user = relationship("User")
    order = relationship("Order")


class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(Integer, primary_key=True, index=True)
    invoice_number = Column(String, unique=True, index=True, nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    order = relationship("Order", back_populates="invoice")


class DeliveryAddress(Base):
    __tablename__ = "delivery_addresses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)  # Receiver name
    phone = Column(String, nullable=False)  # Receiver phone
    address_line1 = Column(String, nullable=False)
    address_line2 = Column(String, nullable=True)
    city = Column(String, nullable=False)
    state = Column(String, nullable=False)
    pincode = Column(String, nullable=False)
    is_default = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="addresses")


class DeliveryArea(Base):
    __tablename__ = "delivery_areas"

    id = Column(Integer, primary_key=True, index=True)
    pincode = Column(String, unique=True, index=True, nullable=False)
    area_name = Column(String, nullable=False)
    delivery_charge = Column(Float, default=0.0)
    estimated_delivery_time = Column(String, default="1-2 days")
    is_available = Column(Boolean, default=True)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)  # Null if for all / admin
    role = Column(String, nullable=True)  # "admin", "customer" or Null
    title = Column(String, nullable=False)
    message = Column(String, nullable=False)
    type = Column(String, nullable=False)  # "order_status", "low_stock", "new_order", "new_user", etc.
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="notifications")


# ----------------- NEW SYSTEM MANAGEMENT MODELS -----------------

class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    company_name = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    whatsapp_number = Column(String, nullable=True)
    email = Column(String, nullable=True)
    address = Column(String, nullable=True)
    city = Column(String, nullable=True)
    pincode = Column(String, nullable=True)
    gst_number = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    status = Column(String, default="active")  # "active" or "inactive"
    created_at = Column(DateTime, default=datetime.utcnow)

    purchases = relationship("Purchase", back_populates="supplier", cascade="all, delete-orphan")
    payments = relationship("SupplierPayment", back_populates="supplier", cascade="all, delete-orphan")


class Purchase(Base):
    __tablename__ = "purchases"

    id = Column(Integer, primary_key=True, index=True)
    purchase_number = Column(String, unique=True, index=True, nullable=False)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    purchase_date = Column(DateTime, default=datetime.utcnow)
    invoice_number = Column(String, nullable=True)
    discount = Column(Float, default=0.0)
    tax = Column(Float, default=0.0)
    total_amount = Column(Float, default=0.0)
    payment_status = Column(String, default="Pending")  # "Pending", "Partially Paid", "Paid"
    status = Column(String, default="Draft")  # "Draft", "Ordered", "Received", "Cancelled"
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=True)
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    supplier = relationship("Supplier", back_populates="purchases")
    branch = relationship("Branch")
    items = relationship("PurchaseItem", back_populates="purchase", cascade="all, delete-orphan")
    payments = relationship("SupplierPayment", back_populates="purchase", cascade="all, delete-orphan")


class PurchaseItem(Base):
    __tablename__ = "purchase_items"

    id = Column(Integer, primary_key=True, index=True)
    purchase_id = Column(Integer, ForeignKey("purchases.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    cost_price = Column(Float, nullable=False)
    selling_price = Column(Float, nullable=False)
    tax = Column(Float, default=0.0)

    purchase = relationship("Purchase", back_populates="items")
    product = relationship("Product")


class SupplierPayment(Base):
    __tablename__ = "supplier_payments"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    purchase_id = Column(Integer, ForeignKey("purchases.id"), nullable=True)
    amount = Column(Float, nullable=False)
    payment_date = Column(DateTime, default=datetime.utcnow)
    payment_method = Column(String, nullable=False)  # "Cash", "UPI", "Bank Transfer", "Cheque"
    reference_number = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    supplier = relationship("Supplier", back_populates="payments")
    purchase = relationship("Purchase", back_populates="payments")


class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, nullable=False)  # positive for stock in, negative for stock out
    movement_type = Column(String, nullable=False)  # "Purchase", "Sale", "Return", "Damage", "Expired", "Manual Adjustment"
    previous_stock = Column(Integer, nullable=False)
    new_stock = Column(Integer, nullable=False)
    reference_number = Column(String, nullable=True)
    reason = Column(String, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    product = relationship("Product")
    user = relationship("User")


class OrderReturn(Base):
    __tablename__ = "order_returns"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    status = Column(String, default="Pending")  # "Pending", "Approved", "Rejected"
    refund_status = Column(String, default="Pending")  # "Pending", "Refunded", "No Refund"
    condition = Column(String, default="Restockable")  # "Restockable", "Damaged", "Expired"
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    order = relationship("Order")
    product = relationship("Product")


# ----------------- MULTI-BRANCH & ENTERPRISE MODELS -----------------

class Branch(Base):
    __tablename__ = "branches"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    code = Column(String, unique=True, index=True, nullable=False)  # e.g. "MAIN", "ANNA01"
    manager_name = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    address = Column(String, nullable=True)
    city = Column(String, nullable=True)
    pincode = Column(String, nullable=True)
    status = Column(String, default="active")  # "active" or "inactive"
    created_at = Column(DateTime, default=datetime.utcnow)

    inventories = relationship("BranchInventory", back_populates="branch", cascade="all, delete-orphan")
    batches = relationship("InventoryBatch", back_populates="branch", cascade="all, delete-orphan")


class BranchInventory(Base):
    __tablename__ = "branch_inventory"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    stock_quantity = Column(Integer, default=0)
    minimum_stock = Column(Integer, default=10)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    branch = relationship("Branch", back_populates="inventories")
    product = relationship("Product")


class StockTransfer(Base):
    __tablename__ = "stock_transfers"

    id = Column(Integer, primary_key=True, index=True)
    transfer_number = Column(String, unique=True, index=True, nullable=False)  # TRF-YYYYMMDD-XXXX
    from_branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False)
    to_branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False)
    status = Column(String, default="Requested")  # "Requested", "Approved", "Dispatched", "Received", "Cancelled"
    notes = Column(String, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    dispatched_at = Column(DateTime, nullable=True)
    received_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    from_branch = relationship("Branch", foreign_keys=[from_branch_id])
    to_branch = relationship("Branch", foreign_keys=[to_branch_id])
    creator = relationship("User", foreign_keys=[created_by])
    items = relationship("StockTransferItem", back_populates="transfer", cascade="all, delete-orphan")


class StockTransferItem(Base):
    __tablename__ = "stock_transfer_items"

    id = Column(Integer, primary_key=True, index=True)
    transfer_id = Column(Integer, ForeignKey("stock_transfers.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    batch_id = Column(Integer, ForeignKey("inventory_batches.id"), nullable=True)

    transfer = relationship("StockTransfer", back_populates="items")
    product = relationship("Product")
    batch = relationship("InventoryBatch")


class InventoryBatch(Base):
    __tablename__ = "inventory_batches"

    id = Column(Integer, primary_key=True, index=True)
    batch_number = Column(String, index=True, nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=True)
    purchase_id = Column(Integer, ForeignKey("purchases.id"), nullable=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=True)
    manufacturing_date = Column(String, nullable=True)  # YYYY-MM-DD
    expiry_date = Column(String, index=True, nullable=False)  # YYYY-MM-DD
    initial_quantity = Column(Integer, nullable=False)
    quantity = Column(Integer, nullable=False)  # remaining stock in this batch
    cost_price = Column(Float, default=0.0)
    status = Column(String, default="active")  # "active", "depleted", "expired"
    received_date = Column(DateTime, default=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)

    product = relationship("Product")
    supplier = relationship("Supplier")
    purchase = relationship("Purchase")
    branch = relationship("Branch", back_populates="batches")


class CustomerCreditAccount(Base):
    __tablename__ = "customer_credit_accounts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    customer_name = Column(String, nullable=False)
    customer_phone = Column(String, unique=True, index=True, nullable=False)
    credit_limit = Column(Float, default=10000.0)
    current_due = Column(Float, default=0.0)
    status = Column(String, default="active")  # "active" or "suspended"
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User")
    payments = relationship("CreditPayment", back_populates="account", cascade="all, delete-orphan")


class CreditPayment(Base):
    __tablename__ = "credit_payments"

    id = Column(Integer, primary_key=True, index=True)
    credit_account_id = Column(Integer, ForeignKey("customer_credit_accounts.id"), nullable=False)
    amount = Column(Float, nullable=False)
    payment_date = Column(DateTime, default=datetime.utcnow)
    payment_method = Column(String, nullable=False)  # "Cash", "UPI", "Bank Transfer"
    reference_number = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    account = relationship("CustomerCreditAccount", back_populates="payments")


class SupplierInvoiceDocument(Base):
    __tablename__ = "supplier_invoice_documents"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, nullable=False)
    file_url = Column(String, nullable=False)
    file_type = Column(String, nullable=False)  # "image/png", "image/jpeg", "application/pdf"
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=True)
    extracted_data = Column(String, nullable=True)  # JSON string of extracted invoice items & metadata
    confidence_score = Column(Float, default=0.0)
    status = Column(String, default="Pending Review")  # "Pending Review", "Confirmed", "Rejected"
    purchase_id = Column(Integer, ForeignKey("purchases.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    supplier = relationship("Supplier")
    purchase = relationship("Purchase")


