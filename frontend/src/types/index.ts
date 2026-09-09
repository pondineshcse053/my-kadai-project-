export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  role: 'admin' | 'customer';
  created_at: string;
  is_active: boolean;
}

export interface Category {
  id: number;
  name: string;
  description?: string;
  image_url?: string;
  display_order: number;
  is_active: boolean;
  product_count?: number;
  created_at: string;
}

export interface Product {
  id: number;
  name: string;
  name_ta?: string;
  brand?: string;
  description?: string;
  price: number;
  cost_price?: number;
  discount_price?: number;
  stock_quantity: number;
  unit: 'kg' | 'gram' | 'litre' | 'packet' | 'piece' | string;
  status: 'active' | 'inactive';
  category_id: number;
  image_url?: string;
  created_at: string;
  category?: Category;
  manufacturing_date?: string;
  expiry_date?: string;
  minimum_stock?: number;
  barcode?: string;
  qr_code?: string;
  average_rating?: number;
  total_reviews?: number;
}

export interface CartItem {
  id: number;
  user_id: number;
  product_id: number;
  quantity: number;
  created_at: string;
  product: Product;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  quantity: number;
  price: number;
  cost_price?: number;
  unit: string;
  product?: Product;
}

export interface Order {
  id: number;
  user_id: number;
  total_amount: number;
  discount_amount: number;
  final_amount: number;
  status: 'Pending' | 'Confirmed' | 'Packed' | 'Out for Delivery' | 'Delivered' | 'Cancelled' | 'Returned';
  payment_status: 'Pending' | 'Paid';
  shipping_address: string;
  phone: string;
  created_at: string;
  items: OrderItem[];
  user?: User;
  coupon_code?: string;
  coupon_discount?: number;
  delivery_charge?: number;
  estimated_delivery_time?: string;
  pincode?: string;
  order_type?: 'online' | 'pos' | string;
  payment_method?: 'Cash' | 'UPI' | 'Card' | 'Online' | 'Other' | string;
  customer_name?: string;
  customer_phone?: string;
  notes?: string;
}

export interface Offer {
  id: number;
  title: string;
  description?: string;
  discount_percentage: number;
  coupon_code?: string;
  min_purchase_amount: number;
  image_url?: string;
  is_active: boolean;
  start_date?: string;
  end_date?: string;
  created_at: string;
}

export interface DailySalesReport {
  date: string;
  sales: number;
  orders_count: number;
}

export interface DashboardStats {
  total_products: number;
  total_categories: number;
  total_customers: number;
  today_orders: number;
  today_sales: number;
  pending_orders: number;
  low_stock_products: Product[];
  sales_report: DailySalesReport[];
  out_of_stock_products_count: number;
  low_stock_products_count: number;
  expired_products_count: number;
  expiring_soon_products_count: number;
}

export interface Settings {
  id: number;
  store_name: string;
  store_logo?: string;
  store_phone: string;
  whatsapp_number: string;
  store_address: string;
  default_language: string;
  low_stock_threshold: number;
  delivery_charge: number;
  currency: string;
  business_hours: string;
}

// ----------------- NEW INTERFACES -----------------

export interface WishlistItem {
  id: number;
  user_id: number;
  product_id: number;
  created_at: string;
  product: Product;
}

export interface Review {
  id: number;
  product_id: number;
  user_id: number;
  rating: number;
  comment?: string;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
  user?: User;
  product?: Product;
}

export interface StarDistribution {
  stars_1: number;
  stars_2: number;
  stars_3: number;
  stars_4: number;
  stars_5: number;
}

export interface ProductReviewsSummary {
  average_rating: number;
  total_reviews: number;
  star_distribution: StarDistribution;
  reviews: Review[];
}

export interface Coupon {
  id: number;
  code: string;
  discount_type: 'percentage' | 'fixed';
  percentage_discount: number;
  fixed_amount_discount: number;
  min_order_amount: number;
  max_discount: number;
  start_date?: string;
  expiry_date?: string;
  usage_limit?: number;
  used_count: number;
  is_active: boolean;
  created_at: string;
}

export interface DeliveryAddress {
  id: number;
  user_id: number;
  name: string;
  phone: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
  created_at: string;
}

export interface DeliveryArea {
  id: number;
  pincode: string;
  area_name: string;
  delivery_charge: number;
  estimated_delivery_time: string;
  is_available: boolean;
}

export interface Notification {
  id: number;
  user_id?: number;
  role?: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface CustomerAnalytics {
  id: number;
  name: string;
  email: string;
  phone?: string;
  role: string;
  created_at: string;
  total_orders: number;
  total_spending: number;
  last_order_date?: string;
  is_active: boolean;
}

export interface CategorySalesReport {
  category_name: string;
  sales: number;
}

export interface TopSellingProduct {
  product_id: number;
  name: string;
  quantity_sold: number;
  revenue: number;
  profit?: number;
}

export interface AdvancedDashboardStats {
  total_sales: number;
  today_sales: number;
  monthly_sales: number;
  total_orders: number;
  pending_orders: number;
  total_customers: number;
  total_products: number;
  total_suppliers: number;
  today_purchases: number;
  today_profit: number;
  low_stock_count: number;
  out_of_stock_count: number;
  daily_sales_chart: DailySalesReport[];
  daily_purchases_chart: DailySalesReport[];
  daily_profit_chart: DailySalesReport[];
  category_sales_chart: CategorySalesReport[];
  top_selling_products: TopSellingProduct[];
  top_profitable_products: TopSellingProduct[];
  recent_orders: Order[];
  low_stock_products: Product[];
  expiring_products: Product[];
  current_inventory_value: number;
  pending_supplier_payments: number;
  recent_purchases?: Purchase[];
}


// ----------------- NEW MANAGEMENT INTERFACES -----------------

export interface Supplier {
  id: number;
  name: string;
  company_name?: string;
  phone?: string;
  whatsapp_number?: string;
  email?: string;
  address?: string;
  city?: string;
  pincode?: string;
  gst_number?: string;
  notes?: string;
  status: 'active' | 'inactive';
  created_at: string;
}

export interface SupplierPayment {
  id: number;
  supplier_id: number;
  purchase_id?: number;
  amount: number;
  payment_date: string;
  payment_method: 'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque' | string;
  reference_number?: string;
  notes?: string;
  created_at: string;
}

export interface PurchaseItem {
  id: number;
  purchase_id: number;
  product_id: number;
  quantity: number;
  cost_price: number;
  selling_price: number;
  tax: number;
  product?: Product;
}

export interface Purchase {
  id: number;
  purchase_number: string;
  supplier_id: number;
  purchase_date: string;
  invoice_number?: string;
  discount: number;
  tax: number;
  total_amount: number;
  payment_status: 'Pending' | 'Partially Paid' | 'Paid';
  status: 'Draft' | 'Ordered' | 'Received' | 'Cancelled';
  notes?: string;
  created_at: string;
  supplier?: Supplier;
  items: PurchaseItem[];
  payments: SupplierPayment[];
}

export interface StockMovement {
  id: number;
  product_id: number;
  quantity: number;
  movement_type: 'Purchase' | 'Sale' | 'Return' | 'Damage' | 'Expired' | 'Manual Adjustment' | string;
  previous_stock: number;
  new_stock: number;
  reference_number?: string;
  reason?: string;
  user_id?: number;
  created_at: string;
  product?: Product;
  user?: User;
}

export interface OrderReturn {
  id: number;
  order_id: number;
  product_id: number;
  quantity: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  refund_status: 'Pending' | 'Refunded' | 'No Refund';
  condition: 'Restockable' | 'Damaged' | 'Expired';
  notes?: string;
  created_at: string;
  product?: Product;
}

export interface SupplierDetails {
  supplier: Supplier;
  total_purchases: number;
  total_purchase_amount: number;
  pending_supplier_payment: number;
  products_supplied: Product[];
  purchase_history: Purchase[];
  payment_history: SupplierPayment[];
}

export interface SupplierPurchaseReportRow {
  supplier_name: string;
  company_name?: string;
  total_purchases: number;
  purchase_amount: number;
  paid_amount: number;
  pending_amount: number;
  last_purchase_date?: string;
}

export interface ProfitLossSummary {
  sales_revenue: number;
  product_cost: number;
  gross_profit: number;
  profit_margin_percent: number;
}

export interface DetailedProfitLossResponse {
  sales_revenue: number;
  pos_sales: number;
  online_sales: number;
  pos_orders_count: number;
  online_orders_count: number;
  total_orders_count: number;
  product_cost: number;
  gross_profit: number;
  profit_margin_percent: number;
  average_order_value: number;
}

export interface ProductProfitabilityRow {
  product_id: number;
  product_name: string;
  category_name: string;
  units_sold: number;
  selling_price: number;
  average_cost_price: number;
  revenue: number;
  cost: number;
  profit: number;
  profit_margin_percent: number;
  unit: string;
}

// ----------------- SMART GROCERY UPGRADE INTERFACES -----------------

export interface POSItemCreate {
  product_id: number;
  quantity: number;
  unit_price: number;
  cost_price?: number;
  unit: string;
  discount?: number;
}

export interface POSSaleCreate {
  items: POSItemCreate[];
  customer_name?: string;
  customer_phone?: string;
  payment_method: 'Cash' | 'UPI' | 'Card' | 'Other' | string;
  subtotal: number;
  discount_amount?: number;
  tax_amount?: number;
  delivery_charge?: number;
  final_amount: number;
  amount_tendered?: number;
  change_amount?: number;
  coupon_code?: string;
  notes?: string;
}

export interface POSSaleResponse {
  order: Order;
  invoice_number: string;
  change_amount: number;
  items_count: number;
}

export interface SalesPredictionItem {
  product_id: number;
  product_name: string;
  category_name: string;
  unit: string;
  current_stock: number;
  historical_sales_7d: number;
  historical_sales_30d: number;
  predicted_7d_demand: number;
  predicted_14d_demand: number;
  predicted_30d_demand: number;
  expected_shortage_7d: number;
  demand_trend: 'HIGH DEMAND' | 'STOCK SUFFICIENT' | 'LOW DEMAND' | string;
  confidence_score: 'High' | 'Medium' | 'Low' | 'Insufficient Data' | string;
  confidence_percentage: number;
  recommended_purchase_qty: number;
  insufficient_data: boolean;
  data_points: number;
  daily_average_sales: number;
}

export interface SalesPredictionResponse {
  predictions: SalesPredictionItem[];
  total_analyzed: number;
  high_demand_count: number;
  insufficient_data_notice?: string;
}

export interface SmartRestockItem {
  product_id: number;
  product_name: string;
  category_name: string;
  unit: string;
  current_stock: number;
  minimum_stock: number;
  average_daily_sales: number;
  sales_velocity_30d: number;
  estimated_days_of_stock: number;
  reorder_level: number;
  recommended_order_quantity: number;
  recommendation_level: 'ORDER_NOW' | 'ORDER_SOON' | 'STOCK_SUFFICIENT' | string;
  recommendation_label: string;
  preferred_supplier_id?: number;
  preferred_supplier_name?: string;
  cost_price: number;
  estimated_order_cost: number;
  expiry_date?: string;
}

export interface SmartRestockResponse {
  items: SmartRestockItem[];
  order_now_count: number;
  order_soon_count: number;
  stock_sufficient_count: number;
  total_estimated_cost: number;
}

export interface SlowMovingProductItem {
  product_id: number;
  product_name: string;
  category_name: string;
  unit: string;
  current_stock: number;
  cost_price: number;
  selling_price: number;
  stock_value: number;
  units_sold_in_period: number;
  revenue_in_period: number;
  days_since_last_sale?: number;
  last_sale_date?: string;
  sales_trend: string;
  status: 'Fast Moving' | 'Normal' | 'Slow Moving' | 'No Sales' | string;
  recommended_action: string;
  recommendation_details: string;
}

export interface SlowMovingResponse {
  products: SlowMovingProductItem[];
  period_days: number;
  slow_moving_count: number;
  no_sales_count: number;
  total_stagnant_stock_value: number;
}

export interface AIAssistantQuery {
  query: string;
  session_id?: string;
}

export interface AIAssistantResponse {
  answer: string;
  query_category: string;
  confidence: number;
  calculation_breakdown?: Record<string, any>;
  data_table?: Array<Record<string, any>>;
  suggested_followups: string[];
}

export interface SmartInsightsResponse {
  top_selling_product?: {
    id: number;
    name: string;
    units_sold_30d: number;
    revenue: number;
  };
  highest_growth_product?: {
    id: number;
    name: string;
    units_sold_30d: number;
    revenue: number;
  };
  restock_required: Array<{
    id: number;
    name: string;
    stock: number;
    min_stock: number;
    unit: string;
  }>;
  slow_moving_product?: {
    id: number;
    name: string;
    stock: number;
    unit: string;
    locked_value: number;
  };
  expiring_soon_count: number;
  expiring_soon_products: Array<{
    id: number;
    name: string;
    expiry_date: string;
    stock: number;
  }>;
  highest_profit_product?: {
    id: number;
    name: string;
    profit: number;
  };
  predicted_high_demand: Array<any>;
  ai_insight_summary: string;
}


// ==========================================
// ENTERPRISE FEATURE TYPES
// ==========================================

// 1. Branch Management
export interface Branch {
  id: number;
  name: string;
  code: string;
  manager_name?: string;
  phone?: string;
  address?: string;
  city?: string;
  pincode?: string;
  status: 'active' | 'inactive';
  created_at: string;
  total_products_count?: number;
  total_stock_units?: number;
  stock_valuation?: number;
}

export interface BranchCreate {
  name: string;
  code: string;
  manager_name?: string;
  phone?: string;
  address?: string;
  city?: string;
  pincode?: string;
  status?: string;
}

export interface BranchUpdate {
  name?: string;
  code?: string;
  manager_name?: string;
  phone?: string;
  address?: string;
  city?: string;
  pincode?: string;
  status?: string;
}

export interface BranchInventoryItem {
  product_id: number;
  product_name: string;
  category_name: string;
  unit: string;
  price: number;
  cost_price: number;
  stock_quantity: number;
  minimum_stock: number;
}

export interface BranchMetricsResponse {
  branch_id: number;
  branch_name: string;
  branch_code: string;
  total_sales: number;
  total_purchases: number;
  total_profit: number;
  profit_margin: number;
  total_stock_units: number;
  inventory_value: number;
  total_orders_count: number;
  total_customers_served: number;
  top_selling_products: Array<{
    name: string;
    units_sold: number;
    revenue: number;
  }>;
  low_stock_count: number;
}

// 2. Stock Transfers
export interface StockTransferItem {
  id?: number;
  product_id: number;
  product_name?: string;
  quantity: number;
  batch_id?: number;
  batch_number?: string;
  unit?: string;
}

export interface StockTransfer {
  id: number;
  transfer_number: string;
  from_branch_id: number;
  from_branch_name: string;
  to_branch_id: number;
  to_branch_name: string;
  status: 'Requested' | 'Approved' | 'Dispatched' | 'Received' | 'Cancelled';
  notes?: string;
  dispatched_at?: string;
  received_at?: string;
  created_at: string;
  items: StockTransferItem[];
}

export interface StockTransferCreate {
  from_branch_id: number;
  to_branch_id: number;
  notes?: string;
  items: Array<{
    product_id: number;
    quantity: number;
    batch_id?: number;
  }>;
}

export interface StockTransferStatusUpdate {
  status: 'approved' | 'dispatched' | 'received' | 'cancelled';
  notes?: string;
}

// 3. Batch Management & FEFO
export interface InventoryBatch {
  id: number;
  batch_number: string;
  product_id: number;
  product_name: string;
  category_name: string;
  unit: string;
  supplier_id?: number;
  supplier_name?: string;
  branch_id?: number;
  branch_name?: string;
  manufacturing_date?: string;
  expiry_date: string;
  initial_quantity: number;
  quantity: number;
  cost_price: number;
  status: 'active' | 'depleted' | 'expired';
  days_to_expiry: number;
  expiry_status: 'EXPIRED' | 'EXPIRING SOON' | 'VALID';
  created_at: string;
}

export interface BatchExpiryAlertsResponse {
  expired_batches: InventoryBatch[];
  expiring_7d_batches: InventoryBatch[];
  expiring_30d_batches: InventoryBatch[];
  expiring_60d_batches: InventoryBatch[];
  total_expired_count: number;
  total_expiring_soon_count: number;
  total_at_risk_value: number;
}

// 4. Customer Credit / Udhar
export interface CreditPayment {
  id: number;
  credit_account_id: number;
  amount: number;
  payment_date: string;
  payment_method: string;
  reference_number?: string;
  notes?: string;
  created_at: string;
}

export interface CustomerCreditAccount {
  id: number;
  user_id?: number;
  customer_name: string;
  customer_phone: string;
  credit_limit: number;
  current_due: number;
  available_credit: number;
  status: 'active' | 'suspended';
  notes?: string;
  created_at: string;
  updated_at: string;
  recent_payments: CreditPayment[];
}

export interface CustomerCreditAccountCreate {
  user_id?: number;
  customer_name: string;
  customer_phone: string;
  credit_limit: number;
  notes?: string;
}

export interface CustomerCreditAccountUpdate {
  customer_name?: string;
  customer_phone?: string;
  credit_limit?: number;
  status?: 'active' | 'suspended';
  notes?: string;
}

export interface CreditPaymentCreate {
  amount: number;
  payment_method?: string;
  reference_number?: string;
  notes?: string;
}

export interface CustomerDueReminderItem {
  account_id: number;
  customer_name: string;
  customer_phone: string;
  current_due: number;
  credit_limit: number;
  days_overdue: number;
  whatsapp_message: string;
  whatsapp_url: string;
}

// 5. Supplier Invoice OCR
export interface OCRParsedItem {
  product_name: string;
  matched_product_id?: number;
  quantity: number;
  cost_price: number;
  selling_price?: number;
  tax_percent: number;
  total_amount: number;
  expiry_date?: string;
  batch_number?: string;
  confidence: number;
  warning?: string;
}

export interface OCRScanResponse {
  document_id?: number;
  supplier_name?: string;
  matched_supplier_id?: number;
  invoice_number?: string;
  invoice_date?: string;
  items: OCRParsedItem[];
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  overall_confidence: number;
  needs_review: boolean;
}

export interface OCRConfirmPurchaseRequest {
  document_id?: number;
  supplier_id: number;
  branch_id?: number;
  invoice_number: string;
  purchase_date: string;
  notes?: string;
  items: OCRParsedItem[];
}

export interface OCRDocumentResponse {
  id: number;
  filename: string;
  file_url: string;
  file_type: string;
  supplier_id?: number;
  status: string;
  confidence_score: number;
  purchase_id?: number;
  created_at: string;
}

// 6. AI Business Insights
export interface BranchComparisonMetric {
  branch_id: number;
  branch_name: string;
  branch_code: string;
  sales: number;
  profit: number;
  growth_rate_pct: number;
  stock_value: number;
  orders_count: number;
}

export interface ActionableRecommendationItem {
  recommendation_id: string;
  category: 'STOCK_TRANSFER' | 'RESTOCK' | 'DISCOUNT' | 'EXPIRY_CLEARANCE' | 'SUPPLIER';
  title: string;
  reason: string;
  source_branch?: string;
  destination_branch?: string;
  product_id?: number;
  product_name?: string;
  suggested_action: string;
  estimated_impact: string;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface AIBusinessInsightsResponse {
  monthly_sales_growth_pct: number;
  monthly_profit_growth_pct: number;
  total_store_revenue_mtd: number;
  total_gross_profit_mtd: number;
  top_selling_category?: string;
  top_supplier_name?: string;
  top_supplier_share_pct: number;
  highest_revenue_branch?: {
    id: number;
    name: string;
    code: string;
    sales: number;
  };
  highest_profit_branch?: {
    id: number;
    name: string;
    code: string;
    profit: number;
  };
  fastest_growing_branch?: {
    id: number;
    name: string;
    code: string;
    sales: number;
  };
  branch_comparisons: BranchComparisonMetric[];
  actionable_recommendations: ActionableRecommendationItem[];
  ai_summary_narrative: string;
}

// ----------------- SAKTHI AI CHATBOT INTERFACES -----------------

export interface ChatProductItem {
  id: number;
  name: string;
  name_ta?: string;
  brand?: string;
  price: number;
  discount_price?: number;
  stock_quantity: number;
  unit: string;
  image_url?: string;
  category_name?: string;
  is_out_of_stock?: boolean;
}

export interface ChatOrderItem {
  id: number;
  order_id: string;
  created_at: string;
  status: string;
  final_amount: number;
  estimated_delivery_time?: string;
  items_count: number;
  items_summary: string[];
}

export interface RecipeIngredientItem {
  name: string;
  quantity?: string;
  product_id?: number;
  product_name?: string;
  price?: number;
  unit?: string;
  is_available: boolean;
  image_url?: string;
}

export interface ChatRecipeItem {
  recipe_name: string;
  dish_name_tamil?: string;
  servings?: string;
  prep_time?: string;
  ingredients: RecipeIngredientItem[];
  instructions?: string[];
  total_cost: number;
  available_items_count: number;
}

export interface ChatAction {
  type: string; // 'ADD_TO_CART' | 'NAVIGATE' | 'VIEW_OFFERS' | 'CONTACT_STORE' | 'TRACK_ORDER'
  product_id?: number;
  quantity?: number;
  product_name?: string;
  price?: number;
  url?: string;
  label?: string;
}

export interface ChatbotResponse {
  reply: string;
  products: ChatProductItem[];
  orders: ChatOrderItem[];
  recipe?: ChatRecipeItem;
  actions: ChatAction[];
  suggestions: string[];
}

export interface ChatMessageUI {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  products?: ChatProductItem[];
  orders?: ChatOrderItem[];
  recipe?: ChatRecipeItem;
  actions?: ChatAction[];
  suggestions?: string[];
  isError?: boolean;
}


