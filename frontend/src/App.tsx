import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';

// Context Providers
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './components/common/Toast';

// Common Components
import { Navbar } from './components/common/Navbar';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { AdminSidebar } from './components/common/AdminSidebar';
import { SakthiChatbot } from './components/customer/chatbot';
import { settingsService } from './services/api';
import { Settings as SettingsType } from './types';

// Customer Pages
import { Home } from './pages/Home';
import { Categories } from './pages/Categories';
import { ProductListing } from './pages/ProductListing';
import { ProductDetails } from './pages/ProductDetails';
import { Search } from './pages/Search';
import { Cart } from './pages/Cart';
import { Checkout } from './pages/Checkout';
import { OrderHistory } from './pages/OrderHistory';
import { UserProfile } from './pages/UserProfile';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Wishlist } from './pages/Wishlist';
import { Invoice } from './pages/Invoice';

// Admin Pages
import { Dashboard } from './pages/admin/Dashboard';
import { CategoryManagement } from './pages/admin/CategoryManagement';
import { ProductManagement } from './pages/admin/ProductManagement';
import { OrderManagement } from './pages/admin/OrderManagement';
import { CustomerManagement } from './pages/admin/CustomerManagement';
import { OffersManagement } from './pages/admin/OffersManagement';
import { SalesReports } from './pages/admin/SalesReports';
import { Settings } from './pages/admin/Settings';
import { LowStockAlerts } from './pages/admin/LowStockAlerts';
import { ExpiryManagement } from './pages/admin/ExpiryManagement.tsx';
import { CouponManagement } from './pages/admin/CouponManagement';
import { DeliveryManagement } from './pages/admin/DeliveryManagement';
import { ReviewManagement } from './pages/admin/ReviewManagement';

// New Admin System Pages
import { SupplierManagement } from './pages/admin/SupplierManagement';
import { SupplierDetails } from './pages/admin/SupplierDetails';
import { PurchaseManagement } from './pages/admin/PurchaseManagement';
import { PurchaseCreate } from './pages/admin/PurchaseCreate';
import { StockMovementManagement } from './pages/admin/StockMovementManagement';
import { StockValuation } from './pages/admin/StockValuation';
import { ProfitLossManagement } from './pages/admin/ProfitLossManagement';
import { ProductProfitabilityReport } from './pages/admin/ProductProfitabilityReport';
import { SupplierPurchaseReport } from './pages/admin/SupplierPurchaseReport';
import { SupplierPaymentsList } from './pages/admin/SupplierPaymentsList';

// Advanced Smart Grocery Store Pages
import { POSBilling } from './pages/admin/POSBilling';
import { SalesPrediction } from './pages/admin/SalesPrediction';
import { SmartRestock } from './pages/admin/SmartRestock';
import { SlowMovingProducts } from './pages/admin/SlowMovingProducts';
import { AIAssistant } from './pages/admin/AIAssistant';

// Enterprise Multi-Branch, FEFO, Credit, OCR & Insights
import { BranchManagement } from './pages/admin/BranchManagement';
import { StockTransfers } from './pages/admin/StockTransfers';
import { BatchManagement } from './pages/admin/BatchManagement';
import { CustomerCredit } from './pages/admin/CustomerCredit';
import { InvoiceScanner } from './pages/admin/InvoiceScanner';
import { AIBusinessInsights } from './pages/admin/AIBusinessInsights';

// Layout for Customer Storefront
const CustomerLayout: React.FC = () => {
  const [settings, setSettings] = React.useState<SettingsType | null>(null);

  React.useEffect(() => {
    const fetchSettings = async () => {
      try {
        const data = await settingsService.get();
        setSettings(data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchSettings();
  }, []);

  const waNumber = settings?.whatsapp_number || '919876543210';
  const formattedNumber = waNumber.replace(/\D/g, '');
  const waUrl = `https://wa.me/${formattedNumber}?text=${encodeURIComponent('Hello Nellai Sri Sakthi Store, I would like to inquire about products.')}`;

  return (
    <div className="flex flex-col min-h-screen bg-gray-50/50 relative pb-16 md:pb-0">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <Outlet />
      </main>
      <footer className="bg-white border-t border-gray-100 py-6 text-center text-xs font-semibold text-gray-400">
        &copy; {new Date().getFullYear()} Nellai Sri Sakthi Store. All rights reserved.
      </footer>
      
      {/* Floating WhatsApp Contact Widget */}
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-20 md:bottom-6 right-22 z-40 bg-[#25D366] hover:bg-[#20ba59] text-white p-3.5 sm:p-4 rounded-full shadow-xl transition-all hover:scale-110 flex items-center justify-center border-2 border-white/80 cursor-pointer"
        title="Contact Store on WhatsApp"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6 fill-current">
          <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.86-4.37 9.864-9.799.002-2.63-1.023-5.101-2.885-6.967C16.63 1.973 14.158.95 11.53.95c-5.437 0-9.861 4.371-9.865 9.8.001 1.62.453 3.206 1.311 4.606L1.874 21.03l5.882-1.528c.002.001.002.001.002.001z"/>
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
        </svg>
      </a>

      {/* Sakthi AI Assistant Floating Chatbot */}
      <SakthiChatbot />

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav />
    </div>
  );
};

// Layout for Admin Dashboard Panel
const AdminLayout: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 text-white">
        <p className="text-sm font-bold tracking-wider animate-pulse">Checking credentials...</p>
      </div>
    );
  }

  // Enforce admin privileges
  if (!user || user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <main className="flex-1 p-8 overflow-y-auto max-h-screen">
        <Outlet />
      </main>
    </div>
  );
};

// Protected routes requiring authentication
const ProtectedRoute: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return <Outlet />;
};

export const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <ToastProvider>
          <CartProvider>
            
            <Routes>
              {/* Auth routes */}
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* Customer storefront */}
              <Route element={<CustomerLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/categories" element={<Categories />} />
                <Route path="/products" element={<ProductListing />} />
                <Route path="/product/:id" element={<ProductDetails />} />
                <Route path="/search" element={<Search />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/wishlist" element={<Wishlist />} />
                
                {/* Protected customer routes */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/checkout" element={<Checkout />} />
                  <Route path="/history" element={<OrderHistory />} />
                  <Route path="/invoice/:orderId" element={<Invoice />} />
                  <Route path="/profile" element={<UserProfile />} />
                </Route>
              </Route>

              {/* Admin Panel routes */}
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="pos" element={<POSBilling />} />
                <Route path="sales-prediction" element={<SalesPrediction />} />
                <Route path="smart-restock" element={<SmartRestock />} />
                <Route path="slow-moving" element={<SlowMovingProducts />} />
                <Route path="ai-assistant" element={<AIAssistant />} />

                {/* Enterprise Suite Routes */}
                <Route path="branches" element={<BranchManagement />} />
                <Route path="stock-transfers" element={<StockTransfers />} />
                <Route path="batches" element={<BatchManagement />} />
                <Route path="customer-credit" element={<CustomerCredit />} />
                <Route path="invoice-scanner" element={<InvoiceScanner />} />
                <Route path="business-insights" element={<AIBusinessInsights />} />
                
                <Route path="categories" element={<CategoryManagement />} />
                <Route path="products" element={<ProductManagement />} />
                <Route path="orders" element={<OrderManagement />} />
                <Route path="customers" element={<CustomerManagement />} />
                <Route path="offers" element={<OffersManagement />} />
                <Route path="coupons" element={<CouponManagement />} />
                <Route path="delivery" element={<DeliveryManagement />} />
                <Route path="reviews" element={<ReviewManagement />} />
                <Route path="reports" element={<SalesReports />} />
                <Route path="settings" element={<Settings />} />
                <Route path="low-stock" element={<LowStockAlerts />} />
                <Route path="expiry" element={<ExpiryManagement />} />
                
                {/* New Grocery Management Routes */}
                <Route path="suppliers" element={<SupplierManagement />} />
                <Route path="suppliers/:id" element={<SupplierDetails />} />
                <Route path="suppliers/payments" element={<SupplierPaymentsList />} />
                <Route path="purchases" element={<PurchaseManagement />} />
                <Route path="purchases/new" element={<PurchaseCreate />} />
                <Route path="stock" element={<StockMovementManagement />} />
                <Route path="stock/valuation" element={<StockValuation />} />
                <Route path="profit-loss" element={<ProfitLossManagement />} />
                <Route path="reports/products-profit" element={<ProductProfitabilityReport />} />
                <Route path="reports/suppliers-purchase" element={<SupplierPurchaseReport />} />
              </Route>

              {/* Catch-all fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>

          </CartProvider>
        </ToastProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;
