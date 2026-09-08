import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShoppingBag, Calendar, MapPin, Phone, CheckCircle2, ChevronDown, ChevronUp, AlertTriangle, FileText } from 'lucide-react';
import { Order } from '../types';
import { orderService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { Loading } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';

export const OrderHistory: React.FC = () => {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null);
  const [reorderLoading, setReorderLoading] = useState<number | null>(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      showToast('Please sign in to view your orders.', 'info');
      navigate('/login');
      return;
    }

    const loadOrders = async () => {
      try {
        const orderHistory = await orderService.list();
        setOrders(orderHistory);
      } catch (err) {
        console.error('Failed to load orders:', err);
        showToast('Failed to fetch order history.', 'error');
      } finally {
        setLoading(false);
      }
    };
    
    if (isAuthenticated) {
      loadOrders();
    }
  }, [isAuthenticated, authLoading, navigate]);

  const toggleExpandOrder = (id: number) => {
    setExpandedOrder(expandedOrder === id ? null : id);
  };

  const handleBuyAgain = async (orderId: number) => {
    setReorderLoading(orderId);
    try {
      const res = await orderService.reorder(orderId);
      showToast(res.message, 'success');
      
      if (res.skipped_items && res.skipped_items.length > 0) {
        const skippedNames = res.skipped_items.map((item: any) => `${item.name} (${item.reason})`).join(', ');
        showToast(`Skipped items: ${skippedNames}`, 'info');
      }

      // Sync cart details in header
      const cartSync = document.getElementById('cart-sync-btn');
      if (cartSync) cartSync.click();
    } catch (err) {
      console.error(err);
      showToast('Failed to reorder items.', 'error');
    } finally {
      setReorderLoading(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Pending': return 'text-amber-600 bg-amber-50 border-amber-105';
      case 'Confirmed': return 'text-blue-600 bg-blue-50 border-blue-105';
      case 'Packed': return 'text-indigo-600 bg-indigo-50 border-indigo-105';
      case 'Out for Delivery': return 'text-purple-600 bg-purple-50 border-purple-105';
      case 'Delivered': return 'text-emerald-600 bg-emerald-50 border-emerald-105';
      case 'Cancelled': return 'text-rose-600 bg-rose-50 border-rose-105';
      default: return 'text-gray-600 bg-gray-50 border-gray-105';
    }
  };

  const statuses = ['Pending', 'Confirmed', 'Packed', 'Out for Delivery', 'Delivered'];

  const getStatusStepIndex = (status: string) => {
    return statuses.indexOf(status);
  };

  if (authLoading || loading) {
    return <Loading message="Loading your order logs..." fullScreen />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      <div className="flex items-center gap-3">
        <div className="bg-emerald-100 text-emerald-800 p-2.5 rounded-2xl">
          <ShoppingBag className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-gray-800 tracking-tight">
          My Order History
        </h1>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          title="No Orders Placed Yet"
          description="You haven't ordered anything from us yet. Start exploring our categories and place your first order today!"
          icon={ShoppingBag}
          actionLabel="Start Shopping"
          actionPath="/"
        />
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const currentStep = getStatusStepIndex(order.status);
            const isExpanded = expandedOrder === order.id;

            return (
              <div 
                key={order.id}
                className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden hover:shadow-md transition-all duration-300"
              >
                {/* Order Summary Header */}
                <div 
                  onClick={() => toggleExpandOrder(order.id)}
                  className="p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 cursor-pointer hover:bg-slate-55/10 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Order Reference</p>
                      <h4 className="font-extrabold text-gray-800 text-base mt-0.5">#ORD{order.id}</h4>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Date Placed</p>
                      <p className="text-sm font-semibold text-gray-700 mt-0.5 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        {new Date(order.created_at).toLocaleDateString(undefined, {
                          year: 'numeric', month: 'long', day: 'numeric'
                        })}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Bill</p>
                      <p className="text-sm font-extrabold text-emerald-700 mt-0.5">₹{order.final_amount.toFixed(2)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-3 md:pt-0">
                    <span className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${getStatusColor(order.status)}`}>
                      {order.status}
                    </span>
                    <button className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600 transition-colors">
                      {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {/* Tracking Progress Bar */}
                {order.status === 'Cancelled' ? (
                  <div className="px-6 pb-6 pt-2">
                    <div className="bg-rose-50 border border-rose-100 p-4 rounded-2xl flex items-center gap-2 text-xs font-bold text-rose-600 my-2">
                      <AlertTriangle className="w-4 h-4 text-rose-500" />
                      <span>This order has been cancelled and cannot be tracked further.</span>
                    </div>
                  </div>
                ) : (
                  <div className="px-6 pb-6 pt-2 border-b border-gray-50 overflow-x-auto">
                    <div className="flex items-center justify-between min-w-[600px] py-4 relative">
                      {/* Connecting line */}
                      <div className="absolute top-1/2 left-[5%] right-[5%] -translate-y-1/2 h-1 bg-gray-100 z-0">
                        <div 
                          className="h-full bg-emerald-600 transition-all duration-500" 
                          style={{ width: `${(currentStep / (statuses.length - 1)) * 100}%` }}
                        ></div>
                      </div>

                      {/* Steps */}
                      {statuses.map((step, idx) => {
                        const completed = idx <= currentStep;
                        const active = idx === currentStep;
                        
                        return (
                          <div key={step} className="flex flex-col items-center z-10 relative">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${
                              completed 
                                ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-600/10' 
                                : 'bg-white border-gray-200 text-gray-400'
                            }`}>
                              {idx < currentStep ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <span className="text-xs font-bold">{idx + 1}</span>
                              )}
                            </div>
                            <span className={`text-[10px] font-bold mt-2 ${
                              active ? 'text-emerald-700 font-extrabold' : completed ? 'text-gray-700' : 'text-gray-400'
                            }`}>
                              {step}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="p-6 bg-slate-50/50 border-t border-gray-50 grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in">
                    
                    {/* Items List */}
                    <div className="md:col-span-2 space-y-3">
                      <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Items Ordered</h5>
                      <div className="bg-white border border-gray-100 rounded-2xl divide-y divide-gray-50 overflow-hidden">
                        {order.items.map((item) => (
                          <div key={item.id} className="p-4 flex justify-between items-center text-sm">
                            <div className="min-w-0 pr-3">
                              <Link to={`/product/${item.product_id}`} className="font-bold text-gray-800 hover:text-emerald-600 transition-colors block truncate">
                                {item.product?.name || 'Grocery Item'}
                              </Link>
                              <p className="text-xs text-gray-400 mt-0.5">
                                {item.quantity} x ₹{item.price} ({item.unit})
                              </p>
                            </div>
                            <span className="font-bold text-gray-700">₹{(item.price * item.quantity).toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Delivery summary */}
                    <div className="space-y-4 bg-white border border-gray-100 p-5 rounded-2xl flex flex-col justify-between">
                      <div className="space-y-4">
                        <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Delivery Summary</h5>
                        
                        <div className="space-y-3 text-xs font-semibold text-gray-500">
                          <div className="flex gap-2">
                            <MapPin className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                            <div className="min-w-0">
                              <p className="font-bold text-gray-850">Address</p>
                              <p className="mt-0.5 leading-relaxed text-gray-600 whitespace-pre-line">{order.shipping_address}</p>
                            </div>
                          </div>

                          <div className="flex gap-2">
                            <Phone className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                            <div>
                              <p className="font-bold text-gray-850">Phone</p>
                              <p className="mt-0.5 text-gray-600">{order.phone}</p>
                            </div>
                          </div>

                          <div className="border-t border-gray-150 pt-3 flex justify-between text-sm font-bold text-gray-850">
                            <span>Grand Total</span>
                            <span className="text-emerald-700 font-extrabold">₹{order.final_amount.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="pt-4 border-t border-gray-100/60 flex flex-col gap-2.5">
                        <button
                          onClick={() => navigate(`/invoice/${order.id}`)}
                          className="w-full py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          View Invoice
                        </button>

                        <button
                          onClick={() => handleBuyAgain(order.id)}
                          disabled={reorderLoading === order.id}
                          className="w-full py-2.5 bg-emerald-650 hover:bg-emerald-750 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          {reorderLoading === order.id ? 'Adding to cart...' : 'Buy Again'}
                        </button>
                      </div>
                    </div>

                  </div>
                )}

              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};

export default OrderHistory;
