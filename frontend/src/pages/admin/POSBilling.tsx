import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, Scan, ShoppingCart, Trash2, Plus, Minus, CreditCard,
  Banknote, QrCode, CheckCircle2, Printer, X, RefreshCw, AlertCircle,
  Tag, User, Phone, ArrowRight, Sparkles, Layers, Check
} from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { posService, categoryService, couponService, getImageUrl } from '../../services/api';
import { Product, Category, POSSaleResponse } from '../../types';
import { useToast } from '../../components/common/Toast';

interface BillItem {
  product: Product;
  quantity: number;
  unit_price: number;
  discount: number;
}

export const POSBilling: React.FC = () => {
  const { addToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  // Bill State
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Other'>('Cash');
  const [tenderedAmount, setTenderedAmount] = useState<string>('');
  
  // Coupon
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponApplied, setCouponApplied] = useState(false);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Scanner
  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  // Completed Sale / Receipt Modal
  const [completedSale, setCompletedSale] = useState<POSSaleResponse | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Fetch initial products and categories
  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [selectedCategory]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const data = await posService.products(searchQuery, selectedCategory || undefined);
      setProducts(data);
    } catch (err: any) {
      addToast('error', err.response?.data?.detail || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await categoryService.list(true);
      setCategories(data);
    } catch (err) {
      console.error(err);
    }
  };

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Barcode Scanner handler
  useEffect(() => {
    if (isScanning) {
      const scanner = new Html5QrcodeScanner(
        'pos-reader',
        { fps: 10, qrbox: { width: 250, height: 250 } },
        false
      );
      scannerRef.current = scanner;

      scanner.render(
        async (decodedText) => {
          scanner.clear();
          setIsScanning(false);
          await handleBarcodeScanned(decodedText);
        },
        () => {
          // ignore continuous scanning errors
        }
      );
    } else {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(console.error);
        scannerRef.current = null;
      }
    }

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(console.error);
      }
    };
  }, [isScanning]);

  const handleBarcodeScanned = async (code: string) => {
    try {
      const prods = await posService.products(code);
      if (prods.length > 0) {
        addProductToBill(prods[0]);
        addToast('success', `Added: ${prods[0].name}`);
      } else {
        addToast('error', `No product found for barcode: ${code}`);
      }
    } catch (err: any) {
      addToast('error', 'Barcode lookup failed');
    }
  };

  // Add Product to Bill
  const addProductToBill = (product: Product) => {
    // Check expiry
    const todayStr = new Date().toISOString().split('T')[0];
    if (product.expiry_date && product.expiry_date < todayStr) {
      addToast('error', `Cannot sell expired product: ${product.name} (Expired: ${product.expiry_date})`);
      return;
    }

    if (product.stock_quantity <= 0) {
      addToast('error', `Out of stock: ${product.name}`);
      return;
    }

    setBillItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.product.id === product.id);
      if (existingIndex > -1) {
        const currentQty = prev[existingIndex].quantity;
        if (currentQty + 1 > product.stock_quantity) {
          addToast('error', `Only ${product.stock_quantity} units available in stock`);
          return prev;
        }
        const updated = [...prev];
        updated[existingIndex].quantity += 1;
        return updated;
      } else {
        const actualPrice = product.discount_price || product.price;
        return [...prev, { product, quantity: 1, unit_price: actualPrice, discount: 0 }];
      }
    });
  };

  const updateQuantity = (index: number, newQty: number) => {
    if (newQty <= 0) {
      removeItem(index);
      return;
    }
    const item = billItems[index];
    if (newQty > item.product.stock_quantity) {
      addToast('error', `Maximum available stock is ${item.product.stock_quantity} ${item.product.unit}`);
      return;
    }
    setBillItems((prev) => {
      const updated = [...prev];
      updated[index].quantity = newQty;
      return updated;
    });
  };

  const removeItem = (index: number) => {
    setBillItems((prev) => prev.filter((_, i) => i !== index));
  };

  const clearBill = () => {
    if (billItems.length === 0) return;
    if (window.confirm('Are you sure you want to clear the current bill?')) {
      setBillItems([]);
      setCouponCode('');
      setCouponDiscount(0);
      setCouponApplied(false);
      setTenderedAmount('');
    }
  };

  // Calculations
  const subtotal = billItems.reduce((acc, item) => acc + (item.unit_price * item.quantity), 0);
  const totalItemDiscount = billItems.reduce((acc, item) => acc + (item.discount * item.quantity), 0);
  const totalDiscount = totalItemDiscount + couponDiscount;
  const grandTotal = Math.max(0, subtotal - totalDiscount);
  
  const parsedTendered = parseFloat(tenderedAmount) || 0;
  const changeAmount = paymentMethod === 'Cash' && parsedTendered >= grandTotal 
    ? parsedTendered - grandTotal 
    : 0;

  // Coupon Validation
  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    try {
      setValidatingCoupon(true);
      const res = await couponService.validate(couponCode.trim(), subtotal);
      if (res.valid) {
        setCouponDiscount(res.discount_amount);
        setCouponApplied(true);
        addToast('success', res.message || 'Coupon applied successfully!');
      } else {
        setCouponDiscount(0);
        setCouponApplied(false);
        addToast('error', res.message || 'Invalid coupon');
      }
    } catch (err: any) {
      addToast('error', err.response?.data?.detail || 'Coupon validation failed');
    } finally {
      setValidatingCoupon(false);
    }
  };

  // Complete Sale
  const handleCompleteSale = async () => {
    if (billItems.length === 0) {
      addToast('error', 'Add products to bill before checking out');
      return;
    }

    if (paymentMethod === 'Cash' && tenderedAmount && parsedTendered < grandTotal) {
      addToast('error', `Tendered amount (₹${parsedTendered}) is less than Grand Total (₹${grandTotal})`);
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        items: billItems.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
          unit_price: item.unit_price,
          cost_price: item.product.cost_price || 0,
          unit: item.product.unit,
          discount: item.discount
        })),
        customer_name: customerName.trim() || 'Walk-in Customer',
        customer_phone: customerPhone.trim() || undefined,
        payment_method: paymentMethod,
        subtotal: subtotal,
        discount_amount: totalDiscount,
        tax_amount: 0,
        delivery_charge: 0,
        final_amount: grandTotal,
        amount_tendered: paymentMethod === 'Cash' ? (parsedTendered || grandTotal) : grandTotal,
        change_amount: changeAmount,
        coupon_code: couponApplied ? couponCode.toUpperCase() : undefined,
        notes: notes.trim() || undefined
      };

      const response = await posService.sale(payload);
      setCompletedSale(response);
      setShowReceipt(true);
      addToast('success', `Sale completed! Invoice: ${response.invoice_number}`);

      // Reset bill
      setBillItems([]);
      setCouponCode('');
      setCouponDiscount(0);
      setCouponApplied(false);
      setTenderedAmount('');
      setCustomerName('Walk-in Customer');
      setCustomerPhone('');
      setNotes('');

      // Refresh product stock list
      fetchProducts();
    } catch (err: any) {
      addToast('error', err.response?.data?.detail || 'Failed to complete sale');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      
      {/* Top Header Bar */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-emerald-500/20 text-emerald-400 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-500/30 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> SMART POS COUNTER
            </span>
            <span className="text-xs text-slate-400">Live Fast-Checkout System</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white mt-1 flex items-center gap-2">
            Nellai Sri Sakthi Store <span className="text-slate-500 font-normal text-sm">| Terminal #01</span>
          </h1>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <button
            onClick={() => setIsScanning(!isScanning)}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-all shadow-md cursor-pointer ${
              isScanning 
                ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse' 
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            <Scan className="w-4 h-4" />
            {isScanning ? 'Stop Camera Scan' : 'Scan Barcode / QR'}
          </button>
          
          <button
            onClick={clearBill}
            disabled={billItems.length === 0}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 rounded-xl font-semibold text-sm transition-all border border-slate-700 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Reset Bill
          </button>
        </div>
      </div>

      {/* Camera Scanner View Modal */}
      {isScanning && (
        <div className="bg-white rounded-2xl p-6 shadow-2xl border border-indigo-100 animate-in fade-in zoom-in-95 duration-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Scan className="w-5 h-5 text-indigo-600 animate-spin" /> Align Barcode / QR Code to Camera
            </h3>
            <button 
              onClick={() => setIsScanning(false)}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div id="pos-reader" className="w-full max-w-md mx-auto overflow-hidden rounded-xl"></div>
        </div>
      )}

      {/* Main Grid Layout: Catalog on Left, Billing on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT: Product Catalog & Quick Search (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* Search & Category Filter */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3">
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products by Name, Barcode, or Scan code..."
                className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
                autoFocus
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
              <button
                onClick={() => setSelectedCategory(null)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === null
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
              >
                All Items
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Product Cards Grid */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 min-h-[460px]">
            <div className="flex items-center justify-between mb-3 text-xs text-slate-500 font-semibold px-1">
              <span>AVAILABLE PRODUCTS ({products.length})</span>
              <span>Click to add to bill</span>
            </div>

            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center text-slate-400">
                <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mb-2" />
                <span className="text-xs font-medium">Fetching catalog...</span>
              </div>
            ) : products.length === 0 ? (
              <div className="py-20 text-center text-slate-400">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">No active products found</p>
                <p className="text-xs">Try adjusting your search query or category filter</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[560px] overflow-y-auto pr-1">
                {products.map((prod) => {
                  const todayStr = new Date().toISOString().split('T')[0];
                  const isExpired = prod.expiry_date && prod.expiry_date < todayStr;
                  const isOutOfStock = prod.stock_quantity <= 0;
                  const isLowStock = prod.stock_quantity > 0 && prod.stock_quantity <= (prod.minimum_stock ?? 10);
                  const actualPrice = prod.discount_price || prod.price;

                  return (
                    <div
                      key={prod.id}
                      onClick={() => !isExpired && !isOutOfStock && addProductToBill(prod)}
                      className={`relative p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                        isExpired || isOutOfStock 
                          ? 'opacity-50 bg-slate-50 border-slate-200 cursor-not-allowed'
                          : 'bg-white hover:bg-emerald-50/40 hover:border-emerald-400 hover:shadow-md cursor-pointer border-slate-200 active:scale-[0.98]'
                      }`}
                    >
                      <div>
                        {/* Image / Icon preview */}
                        <div className="w-full h-24 bg-slate-100 rounded-lg overflow-hidden mb-2 relative">
                          {prod.image_url ? (
                            <img
                              src={getImageUrl(prod.image_url)}
                              alt={prod.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400">
                              <Layers className="w-6 h-6" />
                            </div>
                          )}
                          
                          {/* Badges */}
                          <div className="absolute top-1.5 left-1.5 flex flex-col gap-1">
                            {isExpired && (
                              <span className="bg-rose-600 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded shadow">
                                EXPIRED
                              </span>
                            )}
                            {isOutOfStock && (
                              <span className="bg-slate-900 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded shadow">
                                OUT OF STOCK
                              </span>
                            )}
                            {isLowStock && !isOutOfStock && (
                              <span className="bg-amber-500 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded shadow">
                                LOW: {prod.stock_quantity}
                              </span>
                            )}
                          </div>
                        </div>

                        <h4 className="font-bold text-xs text-slate-900 line-clamp-1 mb-0.5" title={prod.name}>
                          {prod.name}
                        </h4>
                        <p className="text-[11px] text-slate-400 truncate mb-1">
                          {prod.category?.name || 'General'} • {prod.unit}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 mt-1">
                        <div>
                          <span className="font-black text-sm text-slate-900">
                            ₹{actualPrice.toFixed(2)}
                          </span>
                          {prod.discount_price && (
                            <span className="text-[10px] text-slate-400 line-through ml-1">
                              ₹{prod.price}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                          Qty: {prod.stock_quantity}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Active Bill Ledger & Checkout (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl p-5 shadow-xl border border-slate-200 space-y-4 sticky top-6">
            
            {/* Bill Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">Current Bill</h3>
                  <p className="text-[11px] text-slate-400 font-medium">
                    {billItems.length} {billItems.length === 1 ? 'item' : 'items'} selected
                  </p>
                </div>
              </div>

              {billItems.length > 0 && (
                <button
                  onClick={clearBill}
                  className="text-rose-500 hover:text-rose-700 text-xs font-bold hover:bg-rose-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {/* Customer Information Accordion/Bar */}
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-xs">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 mb-1">
                  <User className="w-3 h-3" /> Customer Name
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Name"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-medium text-slate-800 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 mb-1">
                  <Phone className="w-3 h-3" /> Phone Number
                </label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-medium text-slate-800 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Bill Line Items Table */}
            <div className="max-h-[260px] overflow-y-auto space-y-2 pr-1 divide-y divide-slate-100">
              {billItems.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <ShoppingCart className="w-10 h-10 mx-auto mb-2 text-slate-200 stroke-[1.5]" />
                  <p className="text-sm font-bold text-slate-600">Bill is empty</p>
                  <p className="text-xs">Scan or click products on the left to add</p>
                </div>
              ) : (
                billItems.map((item, idx) => {
                  const lineTotal = item.unit_price * item.quantity - (item.discount * item.quantity);
                  return (
                    <div key={item.product.id} className="pt-2 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-900 truncate" title={item.product.name}>
                          {item.product.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          ₹{item.unit_price.toFixed(2)} / {item.product.unit}
                        </p>
                      </div>

                      {/* Stepper Controls */}
                      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                        <button
                          onClick={() => updateQuantity(idx, item.quantity - 1)}
                          className="w-6 h-6 flex items-center justify-center bg-white hover:bg-slate-200 text-slate-700 rounded font-bold shadow-xs cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-bold text-slate-900 text-xs">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(idx, item.quantity + 1)}
                          className="w-6 h-6 flex items-center justify-center bg-white hover:bg-slate-200 text-slate-700 rounded font-bold shadow-xs cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Line total & Delete */}
                      <div className="text-right min-w-[60px]">
                        <span className="font-black text-slate-900 block">
                          ₹{lineTotal.toFixed(2)}
                        </span>
                      </div>

                      <button
                        onClick={() => removeItem(idx)}
                        className="text-slate-400 hover:text-rose-500 p-1 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Coupon Code Input */}
            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Coupon Code (e.g. WELCOME10)"
                    disabled={couponApplied}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold tracking-wider uppercase focus:outline-none focus:bg-white"
                  />
                </div>
                {couponApplied ? (
                  <button
                    onClick={() => { setCouponApplied(false); setCouponDiscount(0); setCouponCode(''); }}
                    className="px-3 py-2 bg-rose-100 text-rose-700 hover:bg-rose-200 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    onClick={handleApplyCoupon}
                    disabled={validatingCoupon || !couponCode.trim() || billItems.length === 0}
                    className="px-3 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    {validatingCoupon ? 'Checking...' : 'Apply'}
                  </button>
                )}
              </div>
              {couponApplied && (
                <p className="text-[11px] font-bold text-emerald-600 mt-1 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Coupon applied: -₹{couponDiscount.toFixed(2)}
                </p>
              )}
            </div>

            {/* Financial Totals Calculation Box */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal ({billItems.length} items):</span>
                <span className="font-bold">₹{subtotal.toFixed(2)}</span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex items-center justify-between text-emerald-600 font-semibold">
                  <span>Discounts:</span>
                  <span>-₹{totalDiscount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-slate-900 font-black text-lg pt-2 border-t border-slate-200">
                <span>Grand Total:</span>
                <span className="text-emerald-600">₹{grandTotal.toFixed(2)}</span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-slate-400 uppercase">Payment Method</label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'Cash', label: 'Cash', icon: Banknote },
                  { id: 'UPI', label: 'UPI / QR', icon: QrCode },
                  { id: 'Card', label: 'Card', icon: CreditCard },
                  { id: 'Other', label: 'Other', icon: Layers },
                ].map((pm) => {
                  const Icon = pm.icon;
                  const isSelected = paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id as any)}
                      className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        isSelected 
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' 
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <Icon className="w-4 h-4 mb-1" />
                      {pm.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cash Tender Input & Change Calculator */}
            {paymentMethod === 'Cash' && grandTotal > 0 && (
              <div className="bg-amber-50/70 border border-amber-200 p-3.5 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-amber-900">Cash Received (₹):</label>
                  <div className="flex items-center gap-1">
                    {[100, 200, 500, 2000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setTenderedAmount(amt.toString())}
                        className="px-2 py-0.5 bg-white hover:bg-amber-100 border border-amber-300 rounded text-[10px] font-bold text-amber-900 cursor-pointer"
                      >
                        ₹{amt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setTenderedAmount(grandTotal.toString())}
                      className="px-2 py-0.5 bg-amber-600 text-white rounded text-[10px] font-bold cursor-pointer"
                    >
                      Exact
                    </button>
                  </div>
                </div>

                <input
                  type="number"
                  value={tenderedAmount}
                  onChange={(e) => setTenderedAmount(e.target.value)}
                  placeholder={`e.g. ${grandTotal}`}
                  className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-sm font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />

                {parsedTendered >= grandTotal && (
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-800 pt-1 border-t border-amber-200/80">
                    <span>Change Due to Customer:</span>
                    <span className="text-base font-black text-emerald-700">₹{changeAmount.toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}

            {/* UPI Helper preview */}
            {paymentMethod === 'UPI' && (
              <div className="bg-indigo-50 border border-indigo-200 p-3 rounded-xl flex items-center gap-3">
                <div className="p-2 bg-white rounded-lg shadow-xs">
                  <QrCode className="w-6 h-6 text-indigo-600" />
                </div>
                <div className="text-xs">
                  <p className="font-bold text-indigo-900">Scan Store Counter QR / Collect</p>
                  <p className="text-[11px] text-indigo-700">UPI Amount: ₹{grandTotal.toFixed(2)}</p>
                </div>
              </div>
            )}

            {/* Checkout Action Button */}
            <button
              onClick={handleCompleteSale}
              disabled={submitting || billItems.length === 0}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-black text-sm tracking-wide shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.99]"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" /> Processing Sale & Updating Stock...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5" /> COMPLETE SALE • ₹{grandTotal.toFixed(2)}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* POS Receipt Modal */}
      {showReceipt && completedSale && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            
            {/* Modal Top */}
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between print:hidden">
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Sale Completed Successfully
              </span>
              <button 
                onClick={() => setShowReceipt(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Receipt Body */}
            <div id="printable-pos-receipt" className="p-6 bg-white space-y-4 text-xs font-mono text-slate-800">
              <div className="text-center border-b border-dashed border-slate-300 pb-4">
                <h2 className="text-base font-black tracking-wider text-slate-900">
                  NELLAI SRI SAKTHI STORE
                </h2>
                <p className="text-[11px] text-slate-500">123 Gandhi Road, Adyar, Chennai - 600020</p>
                <p className="text-[11px] text-slate-500">Phone: +91 98765 43210</p>
                <div className="mt-2 inline-block bg-slate-100 px-2 py-0.5 rounded text-[10px] font-bold text-slate-700">
                  RETAIL TAX INVOICE / POS BILL
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600 pb-2 border-b border-dashed border-slate-300">
                <div><strong>Invoice:</strong> {completedSale.invoice_number}</div>
                <div className="text-right"><strong>Date:</strong> {new Date().toLocaleDateString()}</div>
                <div><strong>Customer:</strong> {completedSale.order.customer_name || 'Walk-in'}</div>
                <div className="text-right"><strong>Payment:</strong> {completedSale.order.payment_method}</div>
              </div>

              {/* Items List */}
              <div className="space-y-1.5 py-2 border-b border-dashed border-slate-300">
                <div className="flex justify-between font-bold text-[11px] text-slate-900 border-b border-slate-200 pb-1">
                  <span>Item</span>
                  <span>Qty × Price</span>
                  <span>Total</span>
                </div>
                {completedSale.order.items?.map((item) => (
                  <div key={item.id} className="flex justify-between text-[11px]">
                    <span className="truncate max-w-[140px]">{item.product?.name}</span>
                    <span>{item.quantity} × ₹{item.price.toFixed(2)}</span>
                    <span className="font-bold">₹{(item.quantity * item.price).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Financial Totals */}
              <div className="space-y-1 text-right text-[11px] pt-1">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>₹{completedSale.order.total_amount.toFixed(2)}</span>
                </div>
                {completedSale.order.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discounts:</span>
                    <span>-₹{completedSale.order.discount_amount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-sm text-slate-900 pt-1 border-t border-slate-300">
                  <span>GRAND TOTAL:</span>
                  <span>₹{completedSale.order.final_amount.toFixed(2)}</span>
                </div>
                {completedSale.change_amount > 0 && (
                  <div className="flex justify-between text-slate-600 font-bold">
                    <span>Change Returned:</span>
                    <span>₹{completedSale.change_amount.toFixed(2)}</span>
                  </div>
                )}
              </div>

              <div className="text-center pt-4 border-t border-dashed border-slate-300 text-[10px] text-slate-500">
                <p>Thank you for shopping at Nellai Sri Sakthi Store!</p>
                <p>Please visit again.</p>
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3 print:hidden">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <Printer className="w-4 h-4" /> Print Receipt
              </button>
              <button
                onClick={() => setShowReceipt(false)}
                className="py-2.5 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1 cursor-pointer shadow-md"
              >
                New Bill <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default POSBilling;
