import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Phone, CreditCard, ShieldCheck, CheckCircle2, MessageSquare, ArrowRight, Plus, Tag, Truck, Info, Calendar } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { orderService, settingsService, deliveryService, couponService } from '../services/api';
import { Loading } from '../components/common/Loading';
import { Settings, DeliveryAddress } from '../types';
import { useLanguage } from '../context/LanguageContext';

export const Checkout: React.FC = () => {
  const { t } = useLanguage();
  const { cartItems, cartSubtotal, clearCart, loading: cartLoading } = useCart();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Settings
  const [settings, setSettings] = useState<Settings | null>(null);

  // Address State
  const [savedAddresses, setSavedAddresses] = useState<DeliveryAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [newAddrName, setNewAddrName] = useState('');
  const [newAddrPhone, setNewAddrPhone] = useState('');
  const [newAddrLine1, setNewAddrLine1] = useState('');
  const [newAddrLine2, setNewAddrLine2] = useState('');
  const [newAddrCity, setNewAddrCity] = useState('');
  const [newAddrState, setNewAddrState] = useState('');
  const [newAddrPincode, setNewAddrPincode] = useState('');
  const [addressLoading, setAddressLoading] = useState(false);

  // Delivery & Pincode Validation
  const [activePincode, setActivePincode] = useState('');
  const [pincodeValid, setPincodeValid] = useState<boolean | null>(null);
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [estimatedDeliveryTime, setEstimatedDeliveryTime] = useState('1-2 days');

  // Coupon State
  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponError, setCouponError] = useState('');
  const [couponMessage, setCouponMessage] = useState('');

  // Payment & Submit State
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'card'>('cod');
  const [submitting, setSubmitting] = useState(false);
  const [orderSuccessDetails, setOrderSuccessDetails] = useState<any | null>(null);

  // Load Settings and Saved Addresses
  useEffect(() => {
    const initData = async () => {
      try {
        const [sets, addrs] = await Promise.all([
          settingsService.get(),
          deliveryService.listAddresses()
        ]);
        setSettings(sets);
        setSavedAddresses(addrs);
        
        // Auto select default address
        const def = addrs.find(a => a.is_default);
        if (def) {
          setSelectedAddressId(def.id);
          setActivePincode(def.pincode);
        } else if (addrs.length > 0) {
          setSelectedAddressId(addrs[0].id);
          setActivePincode(addrs[0].pincode);
        } else if (user) {
          // If no saved addresses, fallback to user's profiles
          setNewAddrName(user.name);
          setNewAddrPhone(user.phone || '');
          setNewAddrLine1(user.address || '');
          setShowAddressForm(true);
        }
      } catch (err) {
        console.error('Failed to load checkout settings or addresses:', err);
      }
    };
    if (isAuthenticated) {
      initData();
    }
  }, [isAuthenticated, user]);

  // Sync auth redirect
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      showToast('Please sign in to access checkout.', 'info');
      navigate('/login', { state: { from: { pathname: '/checkout' } } });
    }
  }, [isAuthenticated, authLoading, navigate]);

  // Prevent empty cart checkout
  useEffect(() => {
    if (!orderSuccessDetails && !cartLoading && cartItems.length === 0) {
      showToast('Your shopping cart is empty.', 'info');
      navigate('/cart');
    }
  }, [cartItems, cartLoading, navigate, orderSuccessDetails]);

  // Trigger Pincode Validation whenever pincode changes
  useEffect(() => {
    const validatePincode = async () => {
      if (activePincode.trim().length < 5) {
        setPincodeValid(null);
        setDeliveryCharge(settings?.delivery_charge || 0);
        return;
      }
      setPincodeLoading(true);
      try {
        const area = await deliveryService.validatePincode(activePincode.trim());
        setPincodeValid(true);
        setDeliveryCharge(area.delivery_charge);
        setEstimatedDeliveryTime(area.estimated_delivery_time);
        
        // Recalculate coupon if already applied
        if (couponApplied && couponCode) {
          handleApplyCoupon(new Event('submit') as any);
        }
      } catch (err: any) {
        console.error(err);
        setPincodeValid(false);
        setDeliveryCharge(0);
      } finally {
        setPincodeLoading(false);
      }
    };

    validatePincode();
  }, [activePincode, settings]);

  // Apply Coupon
  const handleApplyCoupon = async (e: React.FormEvent) => {
    e?.preventDefault();
    if (!couponCode.trim()) return;
    
    setCouponError('');
    setCouponMessage('');
    try {
      const res = await couponService.validate(couponCode.trim(), cartSubtotal);
      if (res.valid) {
        setCouponApplied(true);
        setCouponDiscount(res.discount_amount);
        setCouponMessage(res.message);
      } else {
        setCouponApplied(false);
        setCouponDiscount(0);
        setCouponError(res.message);
      }
    } catch (err: any) {
      console.error(err);
      setCouponApplied(false);
      setCouponDiscount(0);
      setCouponError(err.response?.data?.detail || 'Failed to validate coupon.');
    }
  };

  const handleRemoveCoupon = () => {
    setCouponCode('');
    setCouponApplied(false);
    setCouponDiscount(0);
    setCouponError('');
    setCouponMessage('');
  };

  // Add Address Form Submit
  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddrName.trim() || !newAddrPhone.trim() || !newAddrLine1.trim() || !newAddrCity.trim() || !newAddrState.trim() || !newAddrPincode.trim()) {
      showToast('All address fields are required.', 'error');
      return;
    }

    setAddressLoading(true);
    try {
      const newAddr = await deliveryService.saveAddress({
        name: newAddrName,
        phone: newAddrPhone,
        address_line1: newAddrLine1,
        address_line2: newAddrLine2 || undefined,
        city: newAddrCity,
        state: newAddrState,
        pincode: newAddrPincode,
        is_default: savedAddresses.length === 0 // Default if first address
      });

      showToast('New delivery address saved!', 'success');
      setSavedAddresses([...savedAddresses, newAddr]);
      setSelectedAddressId(newAddr.id);
      setActivePincode(newAddr.pincode);
      setShowAddressForm(false);
      
      // Reset form
      setNewAddrName('');
      setNewAddrPhone('');
      setNewAddrLine1('');
      setNewAddrLine2('');
      setNewAddrCity('');
      setNewAddrState('');
      setNewAddrPincode('');
    } catch (err) {
      console.error(err);
      showToast('Failed to save address.', 'error');
    } finally {
      setAddressLoading(false);
    }
  };

  // Place Order
  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (selectedAddressId === null && !showAddressForm) {
      showToast('Please select or add a delivery address.', 'error');
      return;
    }

    if (pincodeValid === false) {
      showToast('Delivery is unavailable for your selected pincode.', 'error');
      return;
    }

    let finalShippingAddress = '';
    let finalPhone = '';
    let finalPincode = '';

    if (selectedAddressId !== null) {
      const selected = savedAddresses.find(a => a.id === selectedAddressId);
      if (selected) {
        finalShippingAddress = `${selected.name}\n${selected.address_line1}${selected.address_line2 ? ', ' + selected.address_line2 : ''}\n${selected.city}, ${selected.state} - ${selected.pincode}`;
        finalPhone = selected.phone;
        finalPincode = selected.pincode;
      }
    }

    if (!finalShippingAddress) {
      showToast('Please select a valid delivery address.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const order = await orderService.place({
        shipping_address: finalShippingAddress,
        phone: finalPhone,
        pincode: finalPincode,
        coupon_code: couponApplied ? couponCode : undefined
      });
      
      showToast('Order placed successfully! Thank you for shopping.', 'success');
      setOrderSuccessDetails(order);
      await clearCart();
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.detail || 'Failed to place order. Please check item stock availability.';
      showToast(errMsg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || cartLoading) {
    return <Loading message="Initializing checkout details..." fullScreen />;
  }

  const grandTotal = Math.max(cartSubtotal - couponDiscount, 0) + deliveryCharge;

  // Render Success view
  if (orderSuccessDetails) {
    const waNumber = settings?.whatsapp_number || '919876543210';
    const formattedNumber = waNumber.replace(/\D/g, '');
    const storeName = settings?.store_name || 'Nellai Sri Sakthi Store';
    
    const orderItemsText = orderSuccessDetails.items.map((item: any) => {
      const name = item.product?.name || 'Product';
      return `${name} - ${item.quantity} ${item.unit}`;
    }).join('\n');

    const messageText = `*Order Confirmation*
*Store*: ${storeName}
*Order ID*: #ORD${orderSuccessDetails.id}

*Products*:
${orderItemsText}

*Total*: ₹${orderSuccessDetails.final_amount.toFixed(2)}

*Delivery Address*:
${orderSuccessDetails.shipping_address}

*Status*: ${orderSuccessDetails.status}`;

    const waUrl = `https://wa.me/${formattedNumber}?text=${encodeURIComponent(messageText)}`;

    return (
      <div className="max-w-md mx-auto py-12 px-4 text-center space-y-6">
        <div className="inline-flex p-4 bg-emerald-50 text-emerald-600 rounded-full">
          <CheckCircle2 className="w-16 h-16" />
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-black text-gray-800">{t('order_success')}</h1>
          <p className="text-gray-500 text-sm">Thank you for your purchase. Your order ID is #ORD{orderSuccessDetails.id}.</p>
        </div>

        <div className="bg-slate-50 border border-slate-100 rounded-3xl p-5 text-left text-sm text-gray-600 space-y-3.5 shadow-sm">
          <div className="flex justify-between border-b border-gray-200/60 pb-2.5 font-bold">
            <span>Store Name</span>
            <span className="text-gray-800">{storeName}</span>
          </div>
          <div className="flex justify-between border-b border-gray-200/60 pb-2.5">
            <span>Customer Name</span>
            <span className="font-semibold text-gray-800">{user?.name}</span>
          </div>
          <div className="flex justify-between border-b border-gray-200/60 pb-2.5">
            <span>Invoice Number</span>
            <span className="font-mono font-bold text-gray-800">
              INV-{new Date().toISOString().slice(0,10).replace(/-/g,'')}-{orderSuccessDetails.id.toString().padStart(4, '0')}
            </span>
          </div>
          <div className="flex justify-between border-b border-gray-200/60 pb-2.5">
            <span>{t('total')}</span>
            <span className="font-semibold text-emerald-700">₹{orderSuccessDetails.final_amount.toFixed(2)}</span>
          </div>
          <div className="flex flex-col gap-1 border-b border-gray-200/60 pb-2.5">
            <span className="text-xs text-gray-400 font-bold uppercase">{t('shipping_address')}</span>
            <span className="font-semibold text-gray-800">{orderSuccessDetails.shipping_address}</span>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-2">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 rounded-2xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/10 transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            {t('whatsapp_confirm')}
          </a>
          
          <button
            onClick={() => navigate('/history')}
            className="w-full border border-gray-200 hover:bg-gray-50 text-gray-600 font-bold py-3 rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            {t('my_orders')}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      
      <h1 className="text-2xl font-extrabold text-gray-800 tracking-tight">
        {t('checkout')}
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Columns: Addresses and Form */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Shipping Addresses Management Section */}
          <div className="bg-white border border-gray-100 p-6 sm:p-8 rounded-3xl shadow-sm space-y-6">
            <div className="flex justify-between items-center border-b border-gray-50 pb-4">
              <h3 className="font-extrabold text-gray-800 text-base flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-600" />
                Select Delivery Address
              </h3>
              {!showAddressForm && (
                <button
                  type="button"
                  onClick={() => setShowAddressForm(true)}
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer bg-emerald-50 px-3 py-1.5 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Address
                </button>
              )}
            </div>

            {/* List Saved Addresses */}
            {!showAddressForm && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {savedAddresses.length === 0 ? (
                  <div className="col-span-2 text-center py-6 text-gray-400 text-xs font-medium">
                    No saved addresses found. Please add a delivery address to continue checkout.
                  </div>
                ) : (
                  savedAddresses.map((addr) => (
                    <label 
                      key={addr.id}
                      className={`border-2 rounded-2xl p-4 flex flex-col justify-between cursor-pointer transition-all ${
                        selectedAddressId === addr.id
                          ? 'border-emerald-600 bg-emerald-50/20'
                          : 'border-gray-100 hover:border-gray-200'
                      }`}
                      onClick={() => {
                        setSelectedAddressId(addr.id);
                        setActivePincode(addr.pincode);
                      }}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-sm text-gray-800">{addr.name}</span>
                          {addr.is_default && (
                            <span className="bg-emerald-100 text-emerald-800 text-[9px] font-bold px-2 py-0.5 rounded">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-600 leading-relaxed font-semibold">
                          {addr.address_line1}{addr.address_line2 ? ', ' + addr.address_line2 : ''}<br />
                          {addr.city}, {addr.state} - {addr.pincode}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-gray-400 mt-4 border-t border-gray-100/50 pt-2 font-bold uppercase tracking-wider">
                        <Phone className="w-3 h-3" />
                        {addr.phone}
                      </div>
                    </label>
                  ))
                )}
              </div>
            )}

            {/* In-place Add Address Form */}
            {showAddressForm && (
              <form onSubmit={handleAddAddress} className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Label (e.g. Home, Office)</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. My Home"
                      value={newAddrName}
                      onChange={(e) => setNewAddrName(e.target.value)}
                      className="mt-1 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Receiver Phone Number</label>
                    <input
                      type="tel"
                      required
                      placeholder="e.g. 9876543210"
                      value={newAddrPhone}
                      onChange={(e) => setNewAddrPhone(e.target.value)}
                      className="mt-1 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Address Line 1</label>
                  <input
                    type="text"
                    required
                    placeholder="House No, Street, Apartment Name"
                    value={newAddrLine1}
                    onChange={(e) => setNewAddrLine1(e.target.value)}
                    className="mt-1 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Address Line 2 (Optional)</label>
                  <input
                    type="text"
                    placeholder="Landmark, Area, Colony"
                    value={newAddrLine2}
                    onChange={(e) => setNewAddrLine2(e.target.value)}
                    className="mt-1 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">City</label>
                    <input
                      type="text"
                      required
                      placeholder="Chennai"
                      value={newAddrCity}
                      onChange={(e) => setNewAddrCity(e.target.value)}
                      className="mt-1 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">State</label>
                    <input
                      type="text"
                      required
                      placeholder="Tamil Nadu"
                      value={newAddrState}
                      onChange={(e) => setNewAddrState(e.target.value)}
                      className="mt-1 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Pincode</label>
                    <input
                      type="text"
                      required
                      placeholder="600020"
                      value={newAddrPincode}
                      onChange={(e) => setNewAddrPincode(e.target.value)}
                      className="mt-1 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={addressLoading}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-xs shadow-md transition-colors cursor-pointer"
                  >
                    {addressLoading ? 'Saving...' : 'Save Address'}
                  </button>
                  {savedAddresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAddressForm(false)}
                      className="border border-gray-200 hover:bg-gray-50 text-gray-600 font-bold px-6 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* Pincode & Delivery Validation Result Card */}
          {activePincode && (
            <div className="bg-white border border-gray-100 p-6 sm:p-8 rounded-3xl shadow-sm space-y-4">
              <h3 className="font-extrabold text-gray-800 text-sm flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-600" />
                Delivery Pincode Status
              </h3>
              
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500">Pincode: <span className="font-bold text-gray-800 font-mono">{activePincode}</span></span>
                
                {pincodeLoading ? (
                  <span className="text-xs text-gray-400 font-bold animate-pulse">Checking pincode availability...</span>
                ) : pincodeValid === true ? (
                  <span className="bg-emerald-50 border border-emerald-100 text-emerald-600 text-xs font-bold px-3 py-1 rounded-xl flex items-center gap-1 animate-pulse">
                    ✓ Delivery Available
                  </span>
                ) : pincodeValid === false ? (
                  <span className="bg-rose-50 border border-rose-100 text-rose-500 text-xs font-bold px-3 py-1 rounded-xl flex items-center gap-1">
                    ✗ Delivery Unavailable
                  </span>
                ) : null}
              </div>

              {pincodeValid === true && (
                <div className="bg-slate-50 border border-slate-100/50 p-4 rounded-2xl flex flex-col sm:flex-row justify-between gap-3 text-xs text-gray-600 leading-none">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Calendar className="w-4.5 h-4.5 text-slate-400" />
                    <span>Est. Delivery: <span className="font-bold text-gray-800">{estimatedDeliveryTime}</span></span>
                  </div>
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Info className="w-4.5 h-4.5 text-slate-400" />
                    <span>Delivery Charge: <span className="font-bold text-gray-800">₹{deliveryCharge.toFixed(2)}</span></span>
                  </div>
                </div>
              )}

              {pincodeValid === false && (
                <p className="text-xs text-rose-500 font-bold bg-rose-50 p-3 rounded-2xl">
                  Sorry, delivery is not available for this pincode. Please select another address or enter a supported pincode (e.g. 600020, 600028).
                </p>
              )}
            </div>
          )}

          {/* Payment Method */}
          <div className="bg-white border border-gray-100 p-6 sm:p-8 rounded-3xl shadow-sm space-y-5">
            <h3 className="font-extrabold text-gray-800 text-base flex items-center gap-2 border-b border-gray-50 pb-3">
              <CreditCard className="w-5 h-5 text-emerald-600" />
              Payment Method
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className={`border-2 rounded-2xl p-4 flex items-center justify-between cursor-pointer transition-all ${
                paymentMethod === 'cod' 
                  ? 'border-emerald-600 bg-emerald-50/20' 
                  : 'border-gray-100 hover:border-gray-200'
              }`}>
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="accent-emerald-600 h-4 w-4"
                  />
                  <div>
                    <p className="text-sm font-bold text-gray-800">Cash on Delivery (COD)</p>
                    <p className="text-xs text-gray-400 mt-0.5">Pay in cash or UPI at delivery</p>
                  </div>
                </div>
              </label>

              <label className={`border-2 rounded-2xl p-4 flex items-center justify-between cursor-pointer transition-all ${
                paymentMethod === 'card' 
                  ? 'border-emerald-600 bg-emerald-50/20' 
                  : 'border-gray-100 hover:border-gray-200'
              }`}>
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'card'}
                    onChange={() => setPaymentMethod('card')}
                    className="accent-emerald-600 h-4 w-4"
                  />
                  <div>
                    <p className="text-sm font-bold text-gray-800">Debit / Credit Card</p>
                    <p className="text-xs text-gray-400 mt-0.5">Mock online banking payment</p>
                  </div>
                </div>
              </label>
            </div>
          </div>

        </div>

        {/* Right Column: Order Summary & Coupon Recalculator */}
        <div className="space-y-6">
          
          {/* Coupon Codes Panel */}
          <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
            <h3 className="font-extrabold text-gray-800 text-base flex items-center gap-1.5 border-b border-gray-50 pb-3">
              <Tag className="w-4.5 h-4.5 text-emerald-600" />
              Apply Discount Coupon
            </h3>

            {!couponApplied ? (
              <form onSubmit={(e) => handleApplyCoupon(e)} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter Coupon Code"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  className="block w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 text-gray-700 font-mono font-bold"
                />
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 rounded-xl text-xs cursor-pointer shadow-sm transition-colors"
                >
                  Apply
                </button>
              </form>
            ) : (
              <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex items-center justify-between">
                <div className="min-w-0 pr-3">
                  <span className="bg-emerald-600 text-white font-mono font-black text-xs px-2 py-0.5 rounded">
                    {couponCode}
                  </span>
                  <p className="text-[11px] text-emerald-600 font-semibold mt-1.5 truncate">
                    {couponMessage || 'Discount Applied Successfully!'}
                  </p>
                </div>
                <button
                  onClick={handleRemoveCoupon}
                  className="text-xs text-rose-500 hover:text-rose-600 font-bold bg-white border border-rose-100 hover:bg-rose-50 px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}

            {couponError && (
              <p className="text-xs text-rose-500 font-semibold mt-1">
                {couponError}
              </p>
            )}

            {/* List some default coupons for convenience */}
            {!couponApplied && (
              <div className="pt-2 border-t border-gray-55/30 mt-2 space-y-1.5">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Available Store Coupons</span>
                <div className="flex flex-wrap gap-2 pt-1">
                  {['SUPER50', 'FLAT100'].map(code => (
                    <button
                      key={code}
                      onClick={() => {
                        setCouponCode(code);
                        setCouponError('');
                      }}
                      className="text-[10px] bg-slate-50 border border-slate-100 hover:bg-slate-100 hover:border-slate-200 text-gray-600 font-mono font-bold px-2 py-1 rounded-lg cursor-pointer transition-all"
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Cart items list and final total calculations */}
          <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
            <h3 className="font-extrabold text-gray-800 text-base border-b border-gray-50 pb-3">{t('shopping_cart')}</h3>
            
            {/* List */}
            <div className="max-h-60 overflow-y-auto space-y-3 pr-2 divide-y divide-gray-50">
              {cartItems.map((item, idx) => (
                <div key={item.id} className={`flex justify-between items-center text-sm ${idx > 0 ? 'pt-3' : ''}`}>
                  <div className="min-w-0 pr-3 font-semibold">
                    <p className="font-bold text-gray-850 truncate">{item.product.name}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {item.quantity} x ₹{item.product.discount_price || item.product.price} ({t(item.product.unit)})
                    </p>
                  </div>
                  <span className="font-bold text-gray-800">
                    ₹{((item.product.discount_price || item.product.price) * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            {/* Calculations Breakdown */}
            <div className="border-t border-gray-100 pt-4 space-y-3 text-sm text-gray-500 font-semibold">
              <div className="flex justify-between">
                <span>Original Total</span>
                <span className="text-gray-800 font-bold">₹{cartSubtotal.toFixed(2)}</span>
              </div>
              
              {couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-extrabold">
                  <span>Coupon Discount ({couponCode})</span>
                  <span>- ₹{couponDiscount.toFixed(2)}</span>
                </div>
              )}
              
              <div className="flex justify-between">
                <span>Delivery Charge</span>
                {deliveryCharge > 0 ? (
                  <span className="text-gray-800 font-bold">₹{deliveryCharge.toFixed(2)}</span>
                ) : (
                  <span className="text-emerald-600 font-extrabold">FREE</span>
                )}
              </div>
              
              <div className="border-t border-gray-100 pt-3 flex justify-between text-base font-extrabold text-gray-850">
                <span>Final Total</span>
                <span className="text-xl text-emerald-700">₹{grandTotal.toFixed(2)}</span>
              </div>
            </div>

            {/* Safety tags */}
            <div className="bg-slate-50 p-3 rounded-2xl flex gap-2 items-center text-slate-500 text-[10px] font-semibold">
              <ShieldCheck className="w-5 h-5 text-slate-400 flex-shrink-0" />
              <span>Safe & Secure Checkout. Premium packing and sanitation guidelines enforced.</span>
            </div>

            {/* Place Order button */}
            <button
              onClick={handlePlaceOrder}
              disabled={submitting || pincodeValid === false || selectedAddressId === null}
              className={`w-full flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white py-3.5 rounded-2xl text-sm font-bold tracking-wide shadow-lg shadow-emerald-600/10 transition-colors mt-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {submitting ? 'Placing Order...' : `${t('place_order')} (₹${grandTotal.toFixed(2)})`}
            </button>
          </div>
        </div>

      </div>

    </div>
  );
};

export default Checkout;
