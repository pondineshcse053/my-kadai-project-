from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import List, Optional, Dict, Any
from datetime import datetime

# ----------------- USER SCHEMAS -----------------
class UserBase(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None
    address: Optional[str] = None

class UserCreate(UserBase):
    password: str
    role: Optional[str] = "customer"  # "admin" or "customer"

class UserUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    password: Optional[str] = None

class UserResponse(UserBase):
    id: int
    role: str
    is_active: bool = True
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None
    user_id: Optional[int] = None

# ----------------- CATEGORY SCHEMAS -----------------
class CategoryBase(BaseModel):
    name: str
    description: Optional[str] = None
    display_order: int = 0
    is_active: bool = True

class CategoryCreate(CategoryBase):
    image_url: Optional[str] = None

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    display_order: Optional[int] = None
    is_active: Optional[bool] = None
    image_url: Optional[str] = None

class CategoryResponse(CategoryBase):
    id: int
    image_url: Optional[str] = None
    product_count: Optional[int] = 0
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

# ----------------- PRODUCT SCHEMAS -----------------
class ProductBase(BaseModel):
    name: str
    name_ta: Optional[str] = None
    brand: Optional[str] = None
    description: Optional[str] = None
    price: float = Field(..., ge=0.0)
    cost_price: Optional[float] = Field(0.0, ge=0.0)
    discount_price: Optional[float] = Field(None, ge=0.0)
    stock_quantity: int = Field(0, ge=0)
    unit: str  # "kg", "gram", "litre", "packet", "piece"
    status: str = "active"  # "active" or "inactive"
    category_id: int
    manufacturing_date: Optional[str] = None
    expiry_date: Optional[str] = None
    minimum_stock: Optional[int] = 10
    barcode: Optional[str] = None
    qr_code: Optional[str] = None

class ProductCreate(ProductBase):
    image_url: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    name_ta: Optional[str] = None
    brand: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = Field(None, ge=0.0)
    cost_price: Optional[float] = Field(None, ge=0.0)
    discount_price: Optional[float] = Field(None, ge=0.0)
    stock_quantity: Optional[int] = Field(None, ge=0)
    unit: Optional[str] = None
    status: Optional[str] = None
    category_id: Optional[int] = None
    image_url: Optional[str] = None
    manufacturing_date: Optional[str] = None
    expiry_date: Optional[str] = None
    minimum_stock: Optional[int] = None
    barcode: Optional[str] = None
    qr_code: Optional[str] = None

class ProductResponse(ProductBase):
    id: int
    image_url: Optional[str] = None
    created_at: datetime
    category: Optional[CategoryResponse] = None
    average_rating: Optional[float] = 0.0
    total_reviews: Optional[int] = 0

    model_config = ConfigDict(from_attributes=True)

# ----------------- CART SCHEMAS -----------------
class CartBase(BaseModel):
    product_id: int
    quantity: int = Field(1, ge=1)

class CartCreate(CartBase):
    pass

class CartUpdate(BaseModel):
    quantity: int = Field(..., ge=1)

class CartResponse(BaseModel):
    id: int
    user_id: int
    product_id: int
    quantity: int
    created_at: datetime
    product: ProductResponse

    model_config = ConfigDict(from_attributes=True)

# ----------------- ORDER SCHEMAS -----------------
class OrderItemResponse(BaseModel):
    id: int
    order_id: int
    product_id: int
    quantity: int
    price: float
    cost_price: Optional[float] = 0.0
    unit: str
    product: Optional[ProductResponse] = None

    model_config = ConfigDict(from_attributes=True)

class OrderCreate(BaseModel):
    shipping_address: str
    phone: str
    coupon_code: Optional[str] = None
    pincode: Optional[str] = None

class OrderStatusUpdate(BaseModel):
    status: str  # "Pending", "Confirmed", "Packed", "Out for Delivery", "Delivered"

class OrderResponse(BaseModel):
    id: int
    user_id: int
    total_amount: float
    discount_amount: float
    final_amount: float
    status: str
    payment_status: str
    shipping_address: str
    phone: str
    coupon_code: Optional[str] = None
    coupon_discount: Optional[float] = 0.0
    delivery_charge: Optional[float] = 0.0
    tax_amount: Optional[float] = 0.0
    estimated_delivery_time: Optional[str] = None
    pincode: Optional[str] = None
    order_type: Optional[str] = "online"
    payment_method: Optional[str] = "Online"
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    items: List[OrderItemResponse]
    user: Optional[UserResponse] = None

    model_config = ConfigDict(from_attributes=True)

# ----------------- OFFER SCHEMAS -----------------
class OfferBase(BaseModel):
    title: str
    description: Optional[str] = None
    discount_percentage: float = Field(..., gt=0.0, le=100.0)
    coupon_code: Optional[str] = None
    min_purchase_amount: float = Field(0.0, ge=0.0)
    is_active: bool = True
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None

class OfferCreate(OfferBase):
    image_url: Optional[str] = None

class OfferUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    discount_percentage: Optional[float] = Field(None, gt=0.0, le=100.0)
    coupon_code: Optional[str] = None
    min_purchase_amount: Optional[float] = Field(None, ge=0.0)
    is_active: Optional[bool] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    image_url: Optional[str] = None

class OfferResponse(OfferBase):
    id: int
    image_url: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

# ----------------- DASHBOARD SCHEMAS -----------------
class LowStockProduct(BaseModel):
    id: int
    name: str
    stock_quantity: int
    unit: str

    model_config = ConfigDict(from_attributes=True)

class DailySalesReport(BaseModel):
    date: str
    sales: float
    orders_count: int

class DashboardStatsResponse(BaseModel):
    total_products: int
    total_categories: int
    total_customers: int
    total_suppliers: Optional[int] = 0
    today_orders: int
    today_sales: float
    today_purchases: Optional[float] = 0.0
    today_profit: Optional[float] = 0.0
    pending_orders: int
    low_stock_products: List[ProductResponse]
    sales_report: List[DailySalesReport]
    out_of_stock_products_count: int
    low_stock_products_count: int
    expired_products_count: int
    expiring_soon_products_count: int
    current_inventory_value: Optional[float] = 0.0
    pending_supplier_payments: Optional[float] = 0.0


# ----------------- SETTINGS SCHEMAS -----------------
class SettingsBase(BaseModel):
    store_name: str
    store_logo: Optional[str] = None
    store_phone: str
    whatsapp_number: str
    store_address: str
    default_language: str = "en"
    low_stock_threshold: int = 10
    delivery_charge: float = 0.0
    currency: str = "INR"
    business_hours: str = "08:00 AM - 09:00 PM"

class SettingsCreate(SettingsBase):
    pass

class SettingsUpdate(BaseModel):
    store_name: Optional[str] = None
    store_logo: Optional[str] = None
    store_phone: Optional[str] = None
    whatsapp_number: Optional[str] = None
    store_address: Optional[str] = None
    default_language: Optional[str] = None
    low_stock_threshold: Optional[int] = None
    delivery_charge: Optional[float] = None
    currency: Optional[str] = None
    business_hours: Optional[str] = None

class SettingsResponse(SettingsBase):
    id: int

    model_config = ConfigDict(from_attributes=True)


# ----------------- WISHLIST SCHEMAS -----------------
class WishlistCreate(BaseModel):
    product_id: int

class WishlistResponse(BaseModel):
    id: int
    user_id: int
    product_id: int
    created_at: datetime
    product: ProductResponse

    model_config = ConfigDict(from_attributes=True)


# ----------------- REVIEW SCHEMAS -----------------
class ReviewCreate(BaseModel):
    product_id: int
    rating: int = Field(..., ge=1, le=5)
    comment: Optional[str] = None

class ReviewUpdate(BaseModel):
    rating: Optional[int] = Field(None, ge=1, le=5)
    comment: Optional[str] = None

class ReviewResponse(BaseModel):
    id: int
    product_id: int
    user_id: int
    rating: int
    comment: Optional[str] = None
    is_hidden: bool
    created_at: datetime
    updated_at: datetime
    user: Optional[UserResponse] = None

    model_config = ConfigDict(from_attributes=True)


# ----------------- COUPON SCHEMAS -----------------
class CouponBase(BaseModel):
    code: str
    discount_type: str = "percentage"  # "percentage" or "fixed"
    percentage_discount: float = Field(0.0, ge=0.0)
    fixed_amount_discount: float = Field(0.0, ge=0.0)
    min_order_amount: float = Field(0.0, ge=0.0)
    max_discount: float = Field(0.0, ge=0.0)
    start_date: Optional[datetime] = None
    expiry_date: Optional[datetime] = None
    usage_limit: Optional[int] = None
    is_active: bool = True

class CouponCreate(CouponBase):
    pass

class CouponUpdate(BaseModel):
    code: Optional[str] = None
    discount_type: Optional[str] = None
    percentage_discount: Optional[float] = None
    fixed_amount_discount: Optional[float] = None
    min_order_amount: Optional[float] = None
    max_discount: Optional[float] = None
    start_date: Optional[datetime] = None
    expiry_date: Optional[datetime] = None
    usage_limit: Optional[int] = None
    is_active: Optional[bool] = None

class CouponResponse(CouponBase):
    id: int
    used_count: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class CouponValidateRequest(BaseModel):
    code: str
    subtotal: float

class CouponValidateResponse(BaseModel):
    valid: bool
    discount_amount: float
    message: str


# ----------------- DELIVERY SCHEMAS -----------------
class DeliveryAddressBase(BaseModel):
    name: str
    phone: str
    address_line1: str
    address_line2: Optional[str] = None
    city: str
    state: str
    pincode: str
    is_default: bool = False

class DeliveryAddressCreate(DeliveryAddressBase):
    pass

class DeliveryAddressUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address_line1: Optional[str] = None
    address_line2: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    is_default: Optional[bool] = None

class DeliveryAddressResponse(DeliveryAddressBase):
    id: int
    user_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class DeliveryAreaBase(BaseModel):
    pincode: str
    area_name: str
    delivery_charge: float = 0.0
    estimated_delivery_time: str = "1-2 days"
    is_available: bool = True

class DeliveryAreaCreate(DeliveryAreaBase):
    pass

class DeliveryAreaResponse(DeliveryAreaBase):
    id: int

    model_config = ConfigDict(from_attributes=True)


# ----------------- NOTIFICATION SCHEMAS -----------------
class NotificationResponse(BaseModel):
    id: int
    user_id: Optional[int] = None
    role: Optional[str] = None
    title: str
    message: str
    type: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ----------------- INVOICE SCHEMAS -----------------
class InvoiceResponse(BaseModel):
    id: int
    invoice_number: str
    order_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ----------------- ADVANCED STATISTICS SCHEMAS -----------------
class CategorySalesReport(BaseModel):
    category_name: str
    sales: float

class TopSellingProduct(BaseModel):
    product_id: int
    name: str
    quantity_sold: int
    revenue: float
    profit: Optional[float] = 0.0

class AdvancedStatsResponse(BaseModel):
    total_sales: float
    today_sales: float
    monthly_sales: float
    total_orders: int
    pending_orders: int
    total_customers: int
    total_products: int
    total_suppliers: Optional[int] = 0
    today_purchases: Optional[float] = 0.0
    today_profit: Optional[float] = 0.0
    low_stock_count: int
    out_of_stock_count: int
    daily_sales_chart: List[DailySalesReport]
    daily_purchases_chart: Optional[List[DailySalesReport]] = []
    daily_profit_chart: Optional[List[DailySalesReport]] = []
    category_sales_chart: List[CategorySalesReport]
    top_selling_products: List[TopSellingProduct]
    top_profitable_products: Optional[List[TopSellingProduct]] = []
    recent_orders: List[OrderResponse]
    low_stock_products: List[ProductResponse]
    expiring_products: List[ProductResponse]
    current_inventory_value: Optional[float] = 0.0
    pending_supplier_payments: Optional[float] = 0.0
    recent_purchases: Optional[List["PurchaseResponse"]] = []


# ----------------- NEW MANAGEMENT SYSTEM SCHEMAS -----------------

# Suppliers
class SupplierBase(BaseModel):
    name: str
    company_name: Optional[str] = None
    phone: Optional[str] = None
    whatsapp_number: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    city: Optional[str] = None
    pincode: Optional[str] = None
    gst_number: Optional[str] = None
    notes: Optional[str] = None
    status: str = "active"

class SupplierCreate(SupplierBase):
    pass

class SupplierUpdate(BaseModel):
    name: Optional[str] = None
    company_name: Optional[str] = None
    phone: Optional[str] = None
    whatsapp_number: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    city: Optional[str] = None
    pincode: Optional[str] = None
    gst_number: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[str] = None

class SupplierResponse(SupplierBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

# Purchase Items
class PurchaseItemBase(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)
    cost_price: float = Field(..., ge=0.0)
    selling_price: float = Field(..., ge=0.0)
    tax: float = Field(0.0, ge=0.0)

class PurchaseItemCreate(PurchaseItemBase):
    pass

class PurchaseItemResponse(PurchaseItemBase):
    id: int
    purchase_id: int
    product: Optional[ProductResponse] = None

    model_config = ConfigDict(from_attributes=True)

# Supplier Payments
class SupplierPaymentBase(BaseModel):
    supplier_id: int
    purchase_id: Optional[int] = None
    amount: float = Field(..., gt=0.0)
    payment_date: datetime
    payment_method: str
    reference_number: Optional[str] = None
    notes: Optional[str] = None

class SupplierPaymentCreate(BaseModel):
    supplier_id: int
    purchase_id: Optional[int] = None
    amount: float = Field(..., gt=0.0)
    payment_date: Optional[datetime] = None
    payment_method: str  # "Cash", "UPI", "Bank Transfer", "Cheque"
    reference_number: Optional[str] = None
    notes: Optional[str] = None

class SupplierPaymentResponse(SupplierPaymentBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class SupplierPaymentDetailsResponse(SupplierPaymentResponse):
    supplier: Optional[SupplierResponse] = None

# Purchases
class PurchaseBase(BaseModel):
    supplier_id: int
    purchase_date: Optional[datetime] = None
    invoice_number: Optional[str] = None
    discount: float = Field(0.0, ge=0.0)
    tax: float = Field(0.0, ge=0.0)
    payment_status: str = "Pending"
    status: str = "Draft"
    notes: Optional[str] = None

class PurchaseCreate(PurchaseBase):
    items: List[PurchaseItemCreate]

class PurchaseUpdate(BaseModel):
    supplier_id: Optional[int] = None
    purchase_date: Optional[datetime] = None
    invoice_number: Optional[str] = None
    discount: Optional[float] = Field(None, ge=0.0)
    tax: Optional[float] = Field(None, ge=0.0)
    payment_status: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None

class PurchaseResponse(PurchaseBase):
    id: int
    purchase_number: str
    total_amount: float
    created_at: datetime
    supplier: Optional[SupplierResponse] = None
    items: List[PurchaseItemResponse] = []
    payments: List[SupplierPaymentResponse] = []

    model_config = ConfigDict(from_attributes=True)

# Stock Movements
class StockMovementBase(BaseModel):
    product_id: int
    quantity: int
    movement_type: str
    previous_stock: int
    new_stock: int
    reference_number: Optional[str] = None
    reason: Optional[str] = None
    user_id: Optional[int] = None

class StockMovementCreate(StockMovementBase):
    pass

class StockMovementManualAdjust(BaseModel):
    product_id: int
    quantity: int
    movement_type: str  # "Manual Adjustment", "Damage", "Expired"
    reason: Optional[str] = None

class StockMovementResponse(StockMovementBase):
    id: int
    created_at: datetime
    product: Optional[ProductResponse] = None
    user: Optional[UserResponse] = None

    model_config = ConfigDict(from_attributes=True)

# Order Returns
class OrderReturnBase(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)
    condition: str = "Restockable"
    notes: Optional[str] = None

class OrderReturnCreate(OrderReturnBase):
    pass

class OrderReturnProcessRequest(BaseModel):
    status: str  # "Approved", "Rejected"
    refund_status: str  # "Pending", "Refunded", "No Refund"
    condition: str  # "Restockable", "Damaged", "Expired"
    notes: Optional[str] = None

class OrderReturnResponse(OrderReturnBase):
    id: int
    order_id: int
    status: str
    refund_status: str
    created_at: datetime
    product: Optional[ProductResponse] = None

    model_config = ConfigDict(from_attributes=True)

# Supplier Details & Reports
class SupplierDetailsResponse(BaseModel):
    supplier: SupplierResponse
    total_purchases: int
    total_purchase_amount: float
    pending_supplier_payment: float
    products_supplied: List[ProductResponse] = []
    purchase_history: List[PurchaseResponse] = []
    payment_history: List[SupplierPaymentResponse] = []

    model_config = ConfigDict(from_attributes=True)

class SupplierPurchaseReportRow(BaseModel):
    supplier_name: str
    company_name: Optional[str] = None
    total_purchases: int
    purchase_amount: float
    paid_amount: float
    pending_amount: float
    last_purchase_date: Optional[str] = None

class ProfitLossSummary(BaseModel):
    sales_revenue: float
    product_cost: float
    gross_profit: float
    profit_margin_percent: float

class DetailedProfitLossResponse(BaseModel):
    sales_revenue: float
    pos_sales: float
    online_sales: float
    pos_orders_count: int
    online_orders_count: int
    total_orders_count: int
    product_cost: float
    gross_profit: float
    profit_margin_percent: float
    average_order_value: float

class ProductProfitabilityRow(BaseModel):
    product_id: int
    product_name: str
    category_name: str
    units_sold: int
    selling_price: float
    average_cost_price: float
    revenue: float
    cost: float
    profit: float
    profit_margin_percent: float
    unit: str


# ----------------- SMART GROCERY UPGRADE SCHEMAS -----------------

class POSItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)
    unit_price: float = Field(..., ge=0.0)
    cost_price: Optional[float] = 0.0
    unit: str
    discount: Optional[float] = 0.0

class POSSaleCreate(BaseModel):
    items: List[POSItemCreate]
    customer_name: Optional[str] = "Walk-in Customer"
    customer_phone: Optional[str] = None
    payment_method: str = "Cash"  # "Cash", "UPI", "Card", "Other"
    subtotal: float = Field(..., ge=0.0)
    discount_amount: float = Field(0.0, ge=0.0)
    tax_amount: float = Field(0.0, ge=0.0)
    delivery_charge: float = Field(0.0, ge=0.0)
    final_amount: float = Field(..., ge=0.0)
    amount_tendered: Optional[float] = None
    change_amount: Optional[float] = 0.0
    coupon_code: Optional[str] = None
    notes: Optional[str] = None
    branch_id: Optional[int] = 1
    customer_credit_account_id: Optional[int] = None

class POSSaleResponse(BaseModel):
    order: OrderResponse
    invoice_number: str
    change_amount: float
    items_count: int

class SalesPredictionItem(BaseModel):
    product_id: int
    product_name: str
    category_name: str
    unit: str
    current_stock: int
    historical_sales_7d: int
    historical_sales_30d: int
    predicted_7d_demand: float
    predicted_14d_demand: float
    predicted_30d_demand: float
    expected_shortage_7d: float
    demand_trend: str  # "HIGH DEMAND" | "STOCK SUFFICIENT" | "LOW DEMAND"
    confidence_score: str  # "High" | "Medium" | "Low" | "Insufficient Data"
    confidence_percentage: float
    recommended_purchase_qty: int
    insufficient_data: bool
    data_points: int
    daily_average_sales: float

class SalesPredictionResponse(BaseModel):
    predictions: List[SalesPredictionItem]
    total_analyzed: int
    high_demand_count: int
    insufficient_data_notice: Optional[str] = None

class SmartRestockItem(BaseModel):
    product_id: int
    product_name: str
    category_name: str
    unit: str
    current_stock: int
    minimum_stock: int
    average_daily_sales: float
    sales_velocity_30d: int
    estimated_days_of_stock: float
    reorder_level: int
    recommended_order_quantity: int
    recommendation_level: str  # "ORDER_NOW" | "ORDER_SOON" | "STOCK_SUFFICIENT"
    recommendation_label: str  # "🔴 Order Now" | "🟠 Order Soon" | "🟢 Stock Sufficient"
    preferred_supplier_id: Optional[int] = None
    preferred_supplier_name: Optional[str] = None
    cost_price: float
    estimated_order_cost: float
    expiry_date: Optional[str] = None

class SmartRestockResponse(BaseModel):
    items: List[SmartRestockItem]
    order_now_count: int
    order_soon_count: int
    stock_sufficient_count: int
    total_estimated_cost: float

class SlowMovingProductItem(BaseModel):
    product_id: int
    product_name: str
    category_name: str
    unit: str
    current_stock: int
    cost_price: float
    selling_price: float
    stock_value: float
    units_sold_in_period: int
    revenue_in_period: float
    days_since_last_sale: Optional[int] = None
    last_sale_date: Optional[str] = None
    sales_trend: str  # "Fast Moving" | "Normal" | "Slow Moving" | "No Sales"
    status: str  # "Fast Moving" | "Normal" | "Slow Moving" | "No Sales"
    recommended_action: str
    recommendation_details: str

class SlowMovingResponse(BaseModel):
    products: List[SlowMovingProductItem]
    period_days: int
    slow_moving_count: int
    no_sales_count: int
    total_stagnant_stock_value: float

class AIAssistantQuery(BaseModel):
    query: str
    session_id: Optional[str] = None

class AIAssistantResponse(BaseModel):
    answer: str
    query_category: str
    confidence: float
    calculation_breakdown: Optional[Dict[str, Any]] = None
    data_table: Optional[List[Dict[str, Any]]] = None
    suggested_followups: List[str] = []

class SmartInsightsResponse(BaseModel):
    top_selling_product: Optional[Dict[str, Any]] = None
    highest_growth_product: Optional[Dict[str, Any]] = None
    restock_required: List[Dict[str, Any]] = []
    slow_moving_product: Optional[Dict[str, Any]] = None
    expiring_soon_count: int
    expiring_soon_products: List[Dict[str, Any]] = []
    highest_profit_product: Optional[Dict[str, Any]] = None
    predicted_high_demand: List[Dict[str, Any]] = []
    ai_insight_summary: str


# ----------------- ENTERPRISE FEATURE SCHEMAS -----------------

# 1. Branch Schemas
class BranchBase(BaseModel):
    name: str
    code: str
    manager_name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    pincode: Optional[str] = None
    status: str = "active"

class BranchCreate(BranchBase):
    pass

class BranchUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    manager_name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    pincode: Optional[str] = None
    status: Optional[str] = None

class BranchInventoryItem(BaseModel):
    product_id: int
    product_name: str
    category_name: str
    unit: str
    price: float
    cost_price: float
    stock_quantity: int
    minimum_stock: int

    model_config = ConfigDict(from_attributes=True)

class BranchResponse(BranchBase):
    id: int
    created_at: datetime
    total_products_count: Optional[int] = 0
    total_stock_units: Optional[int] = 0
    stock_valuation: Optional[float] = 0.0

    model_config = ConfigDict(from_attributes=True)

class BranchMetricsResponse(BaseModel):
    branch_id: int
    branch_name: str
    branch_code: str
    total_sales: float
    total_purchases: float
    total_profit: float
    profit_margin: float
    total_stock_units: int
    inventory_value: float
    total_orders_count: int
    total_customers_served: int
    top_selling_products: List[Dict[str, Any]] = []
    low_stock_count: int = 0


# 2. Stock Transfer Schemas
class StockTransferItemCreate(BaseModel):
    product_id: int
    quantity: int
    batch_id: Optional[int] = None

class StockTransferItemResponse(BaseModel):
    id: int
    product_id: int
    product_name: Optional[str] = None
    quantity: int
    batch_id: Optional[int] = None
    batch_number: Optional[str] = None
    unit: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class StockTransferCreate(BaseModel):
    from_branch_id: int
    to_branch_id: int
    notes: Optional[str] = None
    items: List[StockTransferItemCreate]

class StockTransferStatusUpdate(BaseModel):
    status: str  # "Approved" | "Dispatched" | "Received" | "Cancelled"
    notes: Optional[str] = None

class StockTransferResponse(BaseModel):
    id: int
    transfer_number: str
    from_branch_id: int
    from_branch_name: str
    to_branch_id: int
    to_branch_name: str
    status: str  # "Requested" | "Approved" | "Dispatched" | "Received" | "Cancelled"
    notes: Optional[str] = None
    dispatched_at: Optional[datetime] = None
    received_at: Optional[datetime] = None
    created_at: datetime
    items: List[StockTransferItemResponse]

    model_config = ConfigDict(from_attributes=True)


# 3. Batch Management & FEFO Schemas
class InventoryBatchCreate(BaseModel):
    product_id: int
    batch_number: str
    supplier_id: Optional[int] = None
    purchase_id: Optional[int] = None
    branch_id: Optional[int] = None
    manufacturing_date: Optional[str] = None
    expiry_date: str
    quantity: int
    cost_price: float = 0.0

class InventoryBatchResponse(BaseModel):
    id: int
    batch_number: str
    product_id: int
    product_name: str
    category_name: str
    unit: str
    supplier_id: Optional[int] = None
    supplier_name: Optional[str] = None
    branch_id: Optional[int] = None
    branch_name: Optional[str] = None
    manufacturing_date: Optional[str] = None
    expiry_date: str
    initial_quantity: int
    quantity: int
    cost_price: float
    status: str  # "active" | "depleted" | "expired"
    days_to_expiry: int
    expiry_status: str  # "EXPIRED" | "EXPIRING SOON" | "VALID"
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class BatchExpiryAlertsResponse(BaseModel):
    expired_batches: List[InventoryBatchResponse]
    expiring_7d_batches: List[InventoryBatchResponse]
    expiring_30d_batches: List[InventoryBatchResponse]
    expiring_60d_batches: List[InventoryBatchResponse]
    total_expired_count: int
    total_expiring_soon_count: int
    total_at_risk_value: float


# 4. Customer Credit / Udhar Schemas
class CustomerCreditAccountCreate(BaseModel):
    user_id: Optional[int] = None
    customer_name: str
    customer_phone: str
    credit_limit: float = 10000.0
    notes: Optional[str] = None

class CustomerCreditAccountUpdate(BaseModel):
    credit_limit: Optional[float] = None
    status: Optional[str] = None
    notes: Optional[str] = None

class CreditPaymentCreate(BaseModel):
    amount: float
    payment_method: str = "Cash"  # "Cash", "UPI", "Bank Transfer"
    reference_number: Optional[str] = None
    notes: Optional[str] = None

class CreditPaymentResponse(BaseModel):
    id: int
    credit_account_id: int
    amount: float
    payment_date: datetime
    payment_method: str
    reference_number: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class CustomerCreditAccountResponse(BaseModel):
    id: int
    user_id: Optional[int] = None
    customer_name: str
    customer_phone: str
    credit_limit: float
    current_due: float
    available_credit: float
    status: str
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    recent_payments: List[CreditPaymentResponse] = []

    model_config = ConfigDict(from_attributes=True)

class CustomerDueReminderItem(BaseModel):
    account_id: int
    customer_name: str
    customer_phone: str
    current_due: float
    credit_limit: float
    days_overdue: int
    whatsapp_message: str
    whatsapp_url: str


# 5. Supplier Invoice OCR Schemas
class OCRParsedItem(BaseModel):
    product_name: str
    matched_product_id: Optional[int] = None
    quantity: int
    cost_price: float
    selling_price: Optional[float] = None
    tax_percent: float = 0.0
    total_amount: float
    expiry_date: Optional[str] = None
    batch_number: Optional[str] = None
    confidence: float = 0.95
    warning: Optional[str] = None

class OCRScanResponse(BaseModel):
    document_id: Optional[int] = None
    supplier_name: Optional[str] = None
    matched_supplier_id: Optional[int] = None
    invoice_number: Optional[str] = None
    invoice_date: Optional[str] = None
    items: List[OCRParsedItem]
    subtotal: float
    tax_amount: float
    total_amount: float
    overall_confidence: float
    needs_review: bool

class OCRConfirmPurchaseRequest(BaseModel):
    document_id: Optional[int] = None
    supplier_id: int
    branch_id: Optional[int] = None
    invoice_number: str
    purchase_date: str
    notes: Optional[str] = None
    items: List[OCRParsedItem]

class OCRDocumentResponse(BaseModel):
    id: int
    filename: str
    file_url: str
    file_type: str
    supplier_id: Optional[int] = None
    status: str
    confidence_score: float
    purchase_id: Optional[int] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# 6. AI Business Insights Schemas
class BranchComparisonMetric(BaseModel):
    branch_id: int
    branch_name: str
    branch_code: str
    sales: float
    profit: float
    growth_rate_pct: float
    stock_value: float
    orders_count: int

class ActionableRecommendationItem(BaseModel):
    recommendation_id: str
    category: str  # "STOCK_TRANSFER" | "RESTOCK" | "DISCOUNT" | "EXPIRY_CLEARANCE" | "SUPPLIER"
    title: str
    reason: str
    source_branch: Optional[str] = None
    destination_branch: Optional[str] = None
    product_id: Optional[int] = None
    product_name: Optional[str] = None
    suggested_action: str
    estimated_impact: str
    urgency: str  # "HIGH" | "MEDIUM" | "LOW"

class AIBusinessInsightsResponse(BaseModel):
    monthly_sales_growth_pct: float
    monthly_profit_growth_pct: float
    total_store_revenue_mtd: float
    total_gross_profit_mtd: float
    top_selling_category: Optional[str] = None
    top_supplier_name: Optional[str] = None
    top_supplier_share_pct: float
    highest_revenue_branch: Optional[Dict[str, Any]] = None
    highest_profit_branch: Optional[Dict[str, Any]] = None
    fastest_growing_branch: Optional[Dict[str, Any]] = None
    branch_comparisons: List[BranchComparisonMetric]
    actionable_recommendations: List[ActionableRecommendationItem]
    ai_summary_narrative: str


