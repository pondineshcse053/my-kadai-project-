import axios from 'axios';
import { 
  User, Category, Product, CartItem, Order, Offer, DashboardStats, Settings,
  WishlistItem, Review, ProductReviewsSummary, Coupon, DeliveryAddress, DeliveryArea,
  Notification, CustomerAnalytics, AdvancedDashboardStats, Supplier, SupplierPayment,
  Purchase, StockMovement, OrderReturn, SupplierDetails, SupplierPurchaseReportRow,
  DetailedProfitLossResponse, ProductProfitabilityRow,
  POSSaleCreate, POSSaleResponse, SalesPredictionResponse, SmartRestockResponse,
  SlowMovingResponse, AIAssistantResponse, SmartInsightsResponse,
  Branch, BranchCreate, BranchUpdate, BranchMetricsResponse, BranchInventoryItem,
  StockTransfer, StockTransferCreate,
  InventoryBatch, BatchExpiryAlertsResponse,
  CustomerCreditAccount, CustomerCreditAccountCreate, CustomerCreditAccountUpdate,
  CreditPayment, CreditPaymentCreate, CustomerDueReminderItem,
  OCRScanResponse, OCRConfirmPurchaseRequest, OCRDocumentResponse,
  AIBusinessInsightsResponse, ChatbotResponse
} from '../types';

const API_URL = 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle unauthorized errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token and redirect to login if unauthorized
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register') && window.location.pathname !== '/') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authService = {
  register: async (data: any): Promise<{ user: User }> => {
    const res = await api.post('/auth/register', data);
    return { user: res.data };
  },
  login: async (data: any): Promise<{ access_token: string; token_type: string; user: User }> => {
    const res = await api.post('/auth/login', data);
    return res.data;
  },
  getMe: async (): Promise<User> => {
    const res = await api.get('/auth/me');
    return res.data;
  },
  updateProfile: async (userId: number, data: any): Promise<User> => {
    const res = await api.put(`/users/${userId}`, data);
    return res.data;
  }
};

export const categoryService = {
  list: async (allStatus = false): Promise<Category[]> => {
    const res = await api.get(`/categories?all_status=${allStatus}`);
    return res.data;
  },
  get: async (id: number): Promise<Category> => {
    const res = await api.get(`/categories/${id}`);
    return res.data;
  },
  create: async (data: Omit<Category, 'id' | 'created_at'>): Promise<Category> => {
    const res = await api.post('/categories', data);
    return res.data;
  },
  update: async (id: number, data: Partial<Category>): Promise<Category> => {
    const res = await api.put(`/categories/${id}`, data);
    return res.data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/categories/${id}`);
  },
  uploadImage: async (id: number, file: File): Promise<Category> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post(`/categories/${id}/upload-image`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  }
};

export const productService = {
  list: async (filters: { category_id?: number; search?: string; all_status?: boolean } = {}): Promise<Product[]> => {
    const params = new URLSearchParams();
    if (filters.category_id !== undefined) params.append('category_id', filters.category_id.toString());
    if (filters.search !== undefined) params.append('search', filters.search);
    if (filters.all_status !== undefined) params.append('all_status', filters.all_status.toString());
    
    const res = await api.get(`/products?${params.toString()}`);
    return res.data;
  },
  getAll: async (): Promise<Product[]> => {
    return productService.list({ all_status: true });
  },
  get: async (id: number): Promise<Product> => {
    const res = await api.get(`/products/${id}`);
    return res.data;
  },
  create: async (data: Omit<Product, 'id' | 'created_at' | 'category'>): Promise<Product> => {
    const res = await api.post('/products', data);
    return res.data;
  },
  update: async (id: number, data: Partial<Product>): Promise<Product> => {
    const res = await api.put(`/products/${id}`, data);
    return res.data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/products/${id}`);
  },
  uploadImage: async (id: number, file: File): Promise<Product> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post(`/products/${id}/upload-image`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },
  scan: async (code: string): Promise<Product> => {
    const res = await api.get(`/products/scan/${encodeURIComponent(code)}`);
    return res.data;
  }
};

export const cartService = {
  list: async (): Promise<CartItem[]> => {
    const res = await api.get('/cart');
    return res.data;
  },
  add: async (productId: number, quantity = 1): Promise<CartItem> => {
    const res = await api.post('/cart', { product_id: productId, quantity });
    return res.data;
  },
  update: async (cartItemId: number, quantity: number): Promise<CartItem> => {
    const res = await api.put(`/cart/${cartItemId}`, { quantity });
    return res.data;
  },
  remove: async (cartItemId: number): Promise<void> => {
    await api.delete(`/cart/${cartItemId}`);
  },
  clear: async (): Promise<void> => {
    await api.delete('/cart');
  }
};

export const orderService = {
  list: async (): Promise<Order[]> => {
    const res = await api.get('/orders');
    return res.data;
  },
  get: async (id: number): Promise<Order> => {
    const res = await api.get(`/orders/${id}`);
    return res.data;
  },
  place: async (data: { shipping_address: string; phone: string; coupon_code?: string; pincode?: string }): Promise<Order> => {
    const res = await api.post('/orders', data);
    return res.data;
  },
  updateStatus: async (id: number, status: string): Promise<Order> => {
    const res = await api.put(`/orders/${id}/status`, { status });
    return res.data;
  },
  reorder: async (orderId: number): Promise<{ message: string; added_items: any[]; skipped_items: any[] }> => {
    const res = await api.post(`/orders/${orderId}/reorder`);
    return res.data;
  }
};

export const offerService = {
  list: async (allStatus = false): Promise<Offer[]> => {
    const res = await api.get(`/offers?all_status=${allStatus}`);
    return res.data;
  },
  get: async (id: number): Promise<Offer> => {
    const res = await api.get(`/offers/${id}`);
    return res.data;
  },
  create: async (data: Omit<Offer, 'id' | 'created_at'>): Promise<Offer> => {
    const res = await api.post('/offers', data);
    return res.data;
  },
  update: async (id: number, data: Partial<Offer>): Promise<Offer> => {
    const res = await api.put(`/offers/${id}`, data);
    return res.data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/offers/${id}`);
  },
  uploadImage: async (id: number, file: File): Promise<Offer> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post(`/offers/${id}/upload-image`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  }
};

export const adminService = {
  getStats: async (): Promise<DashboardStats> => {
    const res = await api.get('/dashboard/stats');
    return res.data;
  },
  getAdvancedStats: async (): Promise<AdvancedDashboardStats> => {
    const res = await api.get('/dashboard/advanced-stats');
    return res.data;
  },
  listCustomers: async (): Promise<User[]> => {
    const res = await api.get('/users');
    return res.data;
  },
  getCustomerAnalytics: async (search?: string): Promise<CustomerAnalytics[]> => {
    const params = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await api.get(`/users/analytics${params}`);
    return res.data;
  },
  updateCustomerRole: async (id: number, role: string): Promise<User> => {
    const res = await api.put(`/users/${id}/role?role=${role}`);
    return res.data;
  },
  deleteCustomer: async (id: number): Promise<void> => {
    await api.delete(`/users/${id}`);
  }
};

export const settingsService = {
  get: async (): Promise<Settings> => {
    const res = await api.get('/settings');
    return res.data;
  },
  update: async (data: Partial<Settings>): Promise<Settings> => {
    const res = await api.put('/settings', data);
    return res.data;
  }
};

// ----------------- NEW SERVICES -----------------

export const wishlistService = {
  list: async (): Promise<WishlistItem[]> => {
    const res = await api.get('/wishlist');
    return res.data;
  },
  add: async (productId: number): Promise<WishlistItem> => {
    const res = await api.post('/wishlist', { product_id: productId });
    return res.data;
  },
  remove: async (productId: number): Promise<void> => {
    await api.delete(`/wishlist/${productId}`);
  },
  moveToCart: async (productId: number): Promise<void> => {
    await api.post(`/wishlist/move-to-cart/${productId}`);
  }
};

export const reviewService = {
  listForProduct: async (productId: number): Promise<ProductReviewsSummary> => {
    const res = await api.get(`/reviews/product/${productId}`);
    return res.data;
  },
  listAll: async (): Promise<Review[]> => {
    const res = await api.get('/reviews');
    return res.data;
  },
  submit: async (data: { product_id: number; rating: number; comment?: string }): Promise<Review> => {
    const res = await api.post('/reviews', data);
    return res.data;
  },
  update: async (id: number, data: { rating?: number; comment?: string }): Promise<Review> => {
    const res = await api.put(`/reviews/${id}`, data);
    return res.data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/reviews/${id}`);
  },
  toggleHide: async (id: number): Promise<Review> => {
    const res = await api.put(`/reviews/${id}/hide`);
    return res.data;
  },
  deleteAdmin: async (id: number): Promise<void> => {
    await api.delete(`/reviews/${id}/admin`);
  }
};

export const couponService = {
  list: async (): Promise<Coupon[]> => {
    const res = await api.get('/coupons');
    return res.data;
  },
  get: async (id: number): Promise<Coupon> => {
    const res = await api.get(`/coupons/${id}`);
    return res.data;
  },
  create: async (data: Omit<Coupon, 'id' | 'used_count' | 'created_at'>): Promise<Coupon> => {
    const res = await api.post('/coupons', data);
    return res.data;
  },
  update: async (id: number, data: Partial<Coupon>): Promise<Coupon> => {
    const res = await api.put(`/coupons/${id}`, data);
    return res.data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/coupons/${id}`);
  },
  validate: async (code: string, subtotal: number): Promise<{ valid: boolean; discount_amount: number; message: string }> => {
    const res = await api.post('/coupons/validate', { code, subtotal });
    return res.data;
  }
};

export const deliveryService = {
  listAddresses: async (): Promise<DeliveryAddress[]> => {
    const res = await api.get('/delivery/addresses');
    return res.data;
  },
  saveAddress: async (data: Omit<DeliveryAddress, 'id' | 'user_id' | 'created_at'>): Promise<DeliveryAddress> => {
    const res = await api.post('/delivery/addresses', data);
    return res.data;
  },
  updateAddress: async (id: number, data: Partial<DeliveryAddress>): Promise<DeliveryAddress> => {
    const res = await api.put(`/delivery/addresses/${id}`, data);
    return res.data;
  },
  deleteAddress: async (id: number): Promise<void> => {
    await api.delete(`/delivery/addresses/${id}`);
  },
  listAreas: async (): Promise<DeliveryArea[]> => {
    const res = await api.get('/delivery/areas');
    return res.data;
  },
  saveArea: async (data: Omit<DeliveryArea, 'id'>): Promise<DeliveryArea> => {
    const res = await api.post('/delivery/areas', data);
    return res.data;
  },
  updateArea: async (id: number, data: Omit<DeliveryArea, 'id'>): Promise<DeliveryArea> => {
    const res = await api.put(`/delivery/areas/${id}`, data);
    return res.data;
  },
  deleteArea: async (id: number): Promise<void> => {
    await api.delete(`/delivery/areas/${id}`);
  },
  validatePincode: async (pincode: string): Promise<DeliveryArea> => {
    const res = await api.get(`/delivery/areas/validate/${pincode}`);
    return res.data;
  }
};

export const notificationService = {
  list: async (): Promise<Notification[]> => {
    const res = await api.get('/notifications');
    return res.data;
  },
  markRead: async (id: number): Promise<Notification> => {
    const res = await api.put(`/notifications/${id}/read`);
    return res.data;
  },
  markAllRead: async (): Promise<void> => {
    await api.put('/notifications/read-all');
  },
  getUnreadCount: async (): Promise<{ count: number }> => {
    const res = await api.get('/notifications/unread-count');
    return res.data;
  }
};

// ----------------- NEW SYSTEM MANAGEMENT SERVICES -----------------

export const supplierService = {
  list: async (search?: string, status?: string): Promise<Supplier[]> => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (status) params.append('status', status);
    const res = await api.get(`/suppliers?${params.toString()}`);
    return res.data;
  },
  get: async (id: number): Promise<SupplierDetails> => {
    const res = await api.get(`/suppliers/${id}`);
    return res.data;
  },
  listPayments: async (): Promise<(SupplierPayment & { supplier?: Supplier })[]> => {
    const res = await api.get('/suppliers/payments');
    return res.data;
  },
  create: async (data: any): Promise<Supplier> => {
    const res = await api.post('/suppliers', data);
    return res.data;
  },
  update: async (id: number, data: Partial<Supplier>): Promise<Supplier> => {
    const res = await api.put(`/suppliers/${id}`, data);
    return res.data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/suppliers/${id}`);
  },
  recordPayment: async (supplierId: number, data: any): Promise<SupplierPayment> => {
    const res = await api.post(`/suppliers/${supplierId}/payments`, data);
    return res.data;
  }
};

export const purchaseService = {
  list: async (supplierId?: number, status?: string): Promise<Purchase[]> => {
    const params = new URLSearchParams();
    if (supplierId !== undefined) params.append('supplier_id', supplierId.toString());
    if (status) params.append('status', status);
    const res = await api.get(`/purchases?${params.toString()}`);
    return res.data;
  },
  get: async (id: number): Promise<Purchase> => {
    const res = await api.get(`/purchases/${id}`);
    return res.data;
  },
  create: async (data: any): Promise<Purchase> => {
    const res = await api.post('/purchases', data);
    return res.data;
  },
  update: async (id: number, data: Partial<Purchase>): Promise<Purchase> => {
    const res = await api.put(`/purchases/${id}`, data);
    return res.data;
  },
  updateStatus: async (id: number, status: string): Promise<Purchase> => {
    const res = await api.put(`/purchases/${id}/status`, { status });
    return res.data;
  },
  delete: async (id: number): Promise<void> => {
    await api.delete(`/purchases/${id}`);
  }
};

export const stockService = {
  listMovements: async (productId?: number, movementType?: string): Promise<StockMovement[]> => {
    const params = new URLSearchParams();
    if (productId !== undefined) params.append('product_id', productId.toString());
    if (movementType) params.append('movement_type', movementType);
    const res = await api.get(`/stock-movements?${params.toString()}`);
    return res.data;
  },
  adjust: async (data: { product_id: number; quantity: number; movement_type: string; reason?: string }): Promise<StockMovement> => {
    const res = await api.post('/stock-movements/adjust', data);
    return res.data;
  }
};

export const reportService = {
  getProfitLoss: async (start?: string, end?: string): Promise<DetailedProfitLossResponse> => {
    const params = new URLSearchParams();
    if (start) params.append('start_date', start);
    if (end) params.append('end_date', end);
    const res = await api.get(`/dashboard/profit-loss?${params.toString()}`);
    return res.data;
  },
  getProductProfitability: async (filters: { search?: string; category_id?: number; start_date?: string; end_date?: string; sort_by?: string }): Promise<ProductProfitabilityRow[]> => {
    const params = new URLSearchParams();
    if (filters.search) params.append('search', filters.search);
    if (filters.category_id !== undefined) params.append('category_id', filters.category_id.toString());
    if (filters.start_date) params.append('start_date', filters.start_date);
    if (filters.end_date) params.append('end_date', filters.end_date);
    if (filters.sort_by) params.append('sort_by', filters.sort_by);
    const res = await api.get(`/dashboard/reports/products-profit?${params.toString()}`);
    return res.data;
  },
  getSupplierPurchases: async (start?: string, end?: string): Promise<SupplierPurchaseReportRow[]> => {
    const params = new URLSearchParams();
    if (start) params.append('start_date', start);
    if (end) params.append('end_date', end);
    const res = await api.get(`/dashboard/reports/suppliers-purchase?${params.toString()}`);
    return res.data;
  }
};

export const posService = {
  products: async (query?: string, categoryId?: number): Promise<Product[]> => {
    const params = new URLSearchParams();
    if (query) params.append('query', query);
    if (categoryId !== undefined) params.append('category_id', categoryId.toString());
    const res = await api.get(`/pos/products?${params.toString()}`);
    return res.data;
  },
  sale: async (data: POSSaleCreate): Promise<POSSaleResponse> => {
    const res = await api.post('/pos/sale', data);
    return res.data;
  }
};

export const analyticsService = {
  getSalesPrediction: async (categoryId?: number, horizonDays = 7): Promise<SalesPredictionResponse> => {
    const params = new URLSearchParams();
    if (categoryId !== undefined) params.append('category_id', categoryId.toString());
    params.append('horizon_days', horizonDays.toString());
    const res = await api.get(`/analytics/sales-prediction?${params.toString()}`);
    return res.data;
  },
  getSmartRestock: async (categoryId?: number, urgency?: string): Promise<SmartRestockResponse> => {
    const params = new URLSearchParams();
    if (categoryId !== undefined) params.append('category_id', categoryId.toString());
    if (urgency) params.append('urgency', urgency);
    const res = await api.get(`/analytics/smart-restock?${params.toString()}`);
    return res.data;
  },
  getSlowMoving: async (days = 30, categoryId?: number): Promise<SlowMovingResponse> => {
    const params = new URLSearchParams();
    params.append('days', days.toString());
    if (categoryId !== undefined) params.append('category_id', categoryId.toString());
    const res = await api.get(`/analytics/slow-moving?${params.toString()}`);
    return res.data;
  },
  queryAIAssistant: async (query: string, sessionId?: string): Promise<AIAssistantResponse> => {
    const res = await api.post('/analytics/ai-assistant', { query, session_id: sessionId });
    return res.data;
  },
  getSmartInsights: async (): Promise<SmartInsightsResponse> => {
    const res = await api.get('/analytics/smart-insights');
    return res.data;
  }
};

export const orderReturnService = {
  list: async (orderId: number): Promise<OrderReturn[]> => {
    const res = await api.get(`/orders/${orderId}/returns`);
    return res.data;
  },
  create: async (orderId: number, items: { product_id: number; quantity: number; condition: string; notes?: string }[]): Promise<OrderReturn[]> => {
    const res = await api.post(`/orders/${orderId}/returns`, items);
    return res.data;
  },
  process: async (returnId: number, data: { status: string; refund_status: string; condition: string; notes?: string }): Promise<OrderReturn> => {
    const res = await api.put(`/orders/returns/${returnId}/process`, data);
    return res.data;
  }
};

// ----------------- ENTERPRISE FEATURE SERVICES -----------------

export const branchService = {
  list: async (statusFilter?: string): Promise<Branch[]> => {
    const params = new URLSearchParams();
    if (statusFilter) params.append('status_filter', statusFilter);
    const res = await api.get(`/branches?${params.toString()}`);
    return res.data;
  },
  get: async (id: number): Promise<Branch> => {
    const res = await api.get(`/branches/${id}`);
    return res.data;
  },
  create: async (data: BranchCreate): Promise<Branch> => {
    const res = await api.post('/branches', data);
    return res.data;
  },
  update: async (id: number, data: BranchUpdate): Promise<Branch> => {
    const res = await api.put(`/branches/${id}`, data);
    return res.data;
  },
  delete: async (id: number): Promise<{ message: string }> => {
    const res = await api.delete(`/branches/${id}`);
    return res.data;
  },
  getMetrics: async (id: number): Promise<BranchMetricsResponse> => {
    const res = await api.get(`/branches/${id}/metrics`);
    return res.data;
  },
  getInventory: async (id: number): Promise<BranchInventoryItem[]> => {
    const res = await api.get(`/branches/${id}/inventory`);
    return res.data;
  },
  updateInventoryStock: async (branchId: number, productId: number, stockQuantity: number, minimumStock?: number): Promise<{ message: string }> => {
    const params = new URLSearchParams();
    params.append('stock_quantity', stockQuantity.toString());
    if (minimumStock !== undefined) params.append('minimum_stock', minimumStock.toString());
    const res = await api.put(`/branches/${branchId}/inventory/${productId}?${params.toString()}`);
    return res.data;
  }
};

export const stockTransferService = {
  list: async (branchId?: number, statusFilter?: string): Promise<StockTransfer[]> => {
    const params = new URLSearchParams();
    if (branchId !== undefined) params.append('branch_id', branchId.toString());
    if (statusFilter) params.append('status_filter', statusFilter);
    const res = await api.get(`/stock-transfers?${params.toString()}`);
    return res.data;
  },
  create: async (data: StockTransferCreate): Promise<StockTransfer> => {
    const res = await api.post('/stock-transfers', data);
    return res.data;
  },
  updateStatus: async (id: number, status: string, notes?: string): Promise<StockTransfer> => {
    const res = await api.post(`/stock-transfers/${id}/status`, { status, notes });
    return res.data;
  }
};

export const batchService = {
  list: async (productId?: number, branchId?: number, statusFilter?: string): Promise<InventoryBatch[]> => {
    const params = new URLSearchParams();
    if (productId !== undefined) params.append('product_id', productId.toString());
    if (branchId !== undefined) params.append('branch_id', branchId.toString());
    if (statusFilter) params.append('status_filter', statusFilter);
    const res = await api.get(`/batches?${params.toString()}`);
    return res.data;
  },
  create: async (data: any): Promise<InventoryBatch> => {
    const res = await api.post('/batches', data);
    return res.data;
  },
  getExpiryAlerts: async (branchId?: number): Promise<BatchExpiryAlertsResponse> => {
    const params = new URLSearchParams();
    if (branchId !== undefined) params.append('branch_id', branchId.toString());
    const res = await api.get(`/batches/expiry-alerts?${params.toString()}`);
    return res.data;
  },
  previewFEFO: async (productId: number, quantity: number, branchId?: number) => {
    const params = new URLSearchParams();
    params.append('product_id', productId.toString());
    params.append('quantity', quantity.toString());
    if (branchId !== undefined) params.append('branch_id', branchId.toString());
    const res = await api.get(`/batches/fefo-preview?${params.toString()}`);
    return res.data;
  }
};

export const creditService = {
  list: async (search?: string, statusFilter?: string): Promise<CustomerCreditAccount[]> => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (statusFilter) params.append('status_filter', statusFilter);
    const res = await api.get(`/customer-credit?${params.toString()}`);
    return res.data;
  },
  get: async (id: number): Promise<CustomerCreditAccount> => {
    const res = await api.get(`/customer-credit/${id}`);
    return res.data;
  },
  create: async (data: CustomerCreditAccountCreate): Promise<CustomerCreditAccount> => {
    const res = await api.post('/customer-credit', data);
    return res.data;
  },
  update: async (id: number, data: CustomerCreditAccountUpdate): Promise<CustomerCreditAccount> => {
    const res = await api.put(`/customer-credit/${id}`, data);
    return res.data;
  },
  recordPayment: async (id: number, data: CreditPaymentCreate): Promise<CreditPayment> => {
    const res = await api.post(`/customer-credit/${id}/payments`, data);
    return res.data;
  },
  getDueReminders: async (): Promise<CustomerDueReminderItem[]> => {
    const res = await api.get('/customer-credit/due-reminders');
    return res.data;
  }
};

export const ocrService = {
  scanInvoice: async (file: File): Promise<OCRScanResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/ocr/scan-invoice', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return res.data;
  },
  confirmPurchase: async (data: OCRConfirmPurchaseRequest) => {
    const res = await api.post('/ocr/confirm-purchase', data);
    return res.data;
  },
  getHistory: async (): Promise<OCRDocumentResponse[]> => {
    const res = await api.get('/ocr/history');
    return res.data;
  }
};

export const businessInsightsService = {
  getInsights: async (): Promise<AIBusinessInsightsResponse> => {
    const res = await api.get('/business-insights');
    return res.data;
  }
};

export const chatService = {
  sendMessage: async (
    message: string,
    userId?: string | number,
    history?: { role: string; content: string }[]
  ): Promise<ChatbotResponse> => {
    const res = await api.post('/chat', { message, userId, history });
    return res.data;
  }
};

export const getImageUrl = (path?: string) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `http://localhost:8000${path}`;
};

export default api;
