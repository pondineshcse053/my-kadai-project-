import React, { useState, useEffect } from 'react';
import { 
  ShoppingCart, Eye, X, 
  MapPin, Phone, User 
} from 'lucide-react';
import { Order } from '../../types';
import { orderService, orderReturnService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const OrderManagement: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Return Management states
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnItems, setReturnItems] = useState<{ [productId: number]: { quantity: number; condition: string; notes: string } }>({});
  const [orderReturnsList, setOrderReturnsList] = useState<any[]>([]);
  const [processingReturn, setProcessingReturn] = useState(false);

  const { showToast } = useToast();

  const fetchOrderReturns = async (orderId: number) => {
    try {
      const returns = await orderReturnService.list(orderId);
      setOrderReturnsList(returns);
    } catch (err) {
      console.error('Failed to fetch returns:', err);
    }
  };

  const handleViewOrder = (order: Order) => {
    setSelectedOrder(order);
    fetchOrderReturns(order.id);
  };

  const loadOrders = async () => {
    try {
      const allOrders = await orderService.list();
      setOrders(allOrders);
    } catch (err) {
      console.error('Failed to load orders:', err);
      showToast('Failed to retrieve orders list.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleStatusChange = async (orderId: number, nextStatus: string) => {
    setUpdatingId(orderId);
    try {
      const updated = await orderService.updateStatus(orderId, nextStatus);
      showToast(`Order #${orderId} status advanced to ${nextStatus}!`, 'success');
      
      // Update local state lists
      setOrders(orders.map(o => o.id === orderId ? updated : o));
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(updated);
      }
    } catch (err) {
      console.error('Failed to update status:', err);
      showToast('Failed to advance order status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'Pending': return 'text-amber-700 bg-amber-50 border-amber-100';
      case 'Confirmed': return 'text-blue-700 bg-blue-50 border-blue-100';
      case 'Packed': return 'text-indigo-700 bg-indigo-50 border-indigo-100';
      case 'Out for Delivery': return 'text-purple-700 bg-purple-50 border-purple-100';
      case 'Delivered': return 'text-emerald-700 bg-emerald-50 border-emerald-100';
      default: return 'text-gray-650 bg-gray-50 border-gray-100';
    }
  };

  const filteredOrders = statusFilter === 'all'
    ? orders
    : orders.filter(o => o.status === statusFilter);

  const statuses = ['Pending', 'Confirmed', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned'];

  if (loading) {
    return <Loading message="Loading incoming orders log..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header and status filters */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 tracking-tight flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-emerald-600" />
            Order Management
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Track customer checkouts, confirm payments, and progress items through packing and shipping steps
          </p>
        </div>

        {/* Filter Dropdown */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700"
          >
            <option value="all">All Orders</option>
            {statuses.map(st => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[800px]">
            <thead className="bg-slate-50 border-b border-gray-100">
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                <th className="px-6 py-4">Order ID</th>
                <th className="px-6 py-4">Customer</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4 text-center">Amount</th>
                <th className="px-6 py-4 text-center">Tracking Status</th>
                <th className="px-6 py-4 text-center">Payment</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-400">
                    No orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-55/30">
                    
                    {/* Order ID */}
                    <td className="px-6 py-4">
                      <span className="font-extrabold text-gray-800 text-sm">
                        #{order.id}
                      </span>
                    </td>

                    {/* Customer */}
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-gray-700 text-xs">
                          {order.user?.name || 'Guest User'}
                        </span>
                        <span className="text-[10px] text-gray-400">
                          {order.user?.email || 'N/A'}
                        </span>
                      </div>
                    </td>

                    {/* Date */}
                    <td className="px-6 py-4 text-xs">
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>

                    {/* Final Amount */}
                    <td className="px-6 py-4 text-center font-extrabold text-gray-800">
                      ₹{order.final_amount.toFixed(2)}
                    </td>

                    {/* Workflow status */}
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-block px-2.5 py-1 rounded-xl border text-[10px] font-bold ${getStatusBadgeClass(order.status)}`}>
                        {order.status}
                      </span>
                    </td>

                    {/* Payment status */}
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                        order.payment_status === 'Paid' 
                          ? 'text-emerald-700 bg-emerald-50' 
                          : 'text-rose-700 bg-rose-50'
                      }`}>
                        {order.payment_status}
                      </span>
                    </td>

                    {/* Action controls */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-3 items-center">
                        {/* Change workflow status selector */}
                        <select
                          disabled={updatingId === order.id}
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          className="bg-gray-50 border border-gray-200 rounded-xl px-2 py-1 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-gray-700"
                        >
                          {statuses.map(st => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>

                        {/* View detail button */}
                        <button
                          onClick={() => handleViewOrder(order)}
                          className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DETAIL MODAL: VIEW ORDER ITEMS */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl border border-gray-100/50 overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-gray-800 text-lg">
                  Order Details #{selectedOrder.id}
                </h3>
                <span className="text-[10px] text-gray-400 font-semibold block mt-0.5">
                  Placed on {new Date(selectedOrder.created_at).toLocaleString()}
                </span>
              </div>
              <button 
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 hover:bg-gray-150 rounded-xl text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              
              {/* Customer and status summaries */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Customer Details */}
                <div className="bg-slate-50 p-4 rounded-2xl space-y-2.5 text-xs text-gray-500 font-medium">
                  <h5 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    Customer Information
                  </h5>
                  <p className="font-bold text-gray-850">Name: <span className="text-gray-600 font-semibold">{selectedOrder.user?.name || 'Guest'}</span></p>
                  <p className="font-bold text-gray-850">Email: <span className="text-gray-600 font-semibold">{selectedOrder.user?.email || 'N/A'}</span></p>
                  <p className="font-bold text-gray-850 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    Phone: <span className="text-gray-600 font-semibold">{selectedOrder.phone}</span>
                  </p>
                </div>

                {/* Delivery details */}
                <div className="bg-slate-50 p-4 rounded-2xl space-y-2.5 text-xs text-gray-500 font-medium">
                  <h5 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    Delivery Information
                  </h5>
                  <p className="font-bold text-gray-850">Address:</p>
                  <p className="text-gray-600 leading-relaxed font-semibold">{selectedOrder.shipping_address}</p>
                </div>

              </div>

              {/* Items List */}
              <div className="space-y-2.5">
                <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Ordered Items</h5>
                <div className="border border-gray-150 rounded-2xl overflow-hidden divide-y divide-gray-50 text-sm">
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} className="p-4 flex justify-between items-center">
                      <div>
                        <p className="font-bold text-gray-800">{item.product?.name || 'Grocery Item'}</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {item.quantity} units x ₹{item.price} per {item.unit}
                        </p>
                      </div>
                      <span className="font-bold text-gray-700">₹{(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Returns List */}
              {orderReturnsList.length > 0 && (
                <div className="space-y-2.5">
                  <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Processed Returns</h5>
                  <div className="border border-gray-150 rounded-2xl overflow-hidden divide-y divide-gray-50 text-sm bg-rose-50/20">
                    {orderReturnsList.map((ret) => (
                      <div key={ret.id} className="p-4 flex justify-between items-center text-xs">
                        <div>
                          <p className="font-bold text-rose-800">{ret.product?.name}</p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            Returned: {ret.quantity} units | Condition: <span className="font-bold">{ret.condition}</span>
                          </p>
                          {ret.notes && <p className="text-[10px] text-gray-400 italic">"{ret.notes}"</p>}
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-rose-700 block">Refund: {ret.refund_status}</span>
                          <span className="text-[10px] text-gray-400 block">{new Date(ret.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Price Calculations */}
              <div className="border-t border-gray-50 pt-4 flex flex-col items-end text-sm text-gray-500 font-medium space-y-2">
                <div className="flex justify-between w-64">
                  <span>Items Subtotal:</span>
                  <span className="text-gray-800 font-bold">₹{selectedOrder.total_amount.toFixed(2)}</span>
                </div>
                {selectedOrder.discount_amount > 0 && (
                  <div className="flex justify-between w-64 text-emerald-600">
                    <span>Coupon Discount:</span>
                    <span>- ₹{selectedOrder.discount_amount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between w-64">
                  <span>Delivery Charges:</span>
                  <span className="text-emerald-650 font-bold">FREE</span>
                </div>
                <div className="flex justify-between w-64 border-t border-gray-100 pt-2 text-base font-extrabold text-gray-800">
                  <span>Final Amount Paid:</span>
                  <span className="text-emerald-700">₹{selectedOrder.final_amount.toFixed(2)}</span>
                </div>
              </div>

            </div>

            {/* Footer with status progress buttons */}
            <div className="p-6 border-t border-gray-50 bg-slate-50/50 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-400">Current Status:</span>
                <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${getStatusBadgeClass(selectedOrder.status)}`}>
                  {selectedOrder.status}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 border border-gray-200 bg-white rounded-xl text-gray-500 hover:bg-gray-50 text-xs font-bold"
                >
                  Close
                </button>
                {selectedOrder.status === 'Delivered' && (
                  <button
                    onClick={() => {
                      const initial: any = {};
                      selectedOrder.items.forEach(it => {
                        initial[it.product_id] = { quantity: 0, condition: 'Restockable', notes: '' };
                      });
                      setReturnItems(initial);
                      setReturnModalOpen(true);
                    }}
                    className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-2 rounded-xl text-xs shadow-md"
                  >
                    Record Return
                  </button>
                )}
                {selectedOrder.status !== 'Delivered' && selectedOrder.status !== 'Returned' && selectedOrder.status !== 'Cancelled' && (
                  <button
                    onClick={() => {
                      const nextIdx = statuses.indexOf(selectedOrder.status) + 1;
                      if (nextIdx < 5) {
                        handleStatusChange(selectedOrder.id, statuses[nextIdx]);
                      }
                    }}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl text-xs shadow-md"
                  >
                    Advance to{' '}
                    {statuses[statuses.indexOf(selectedOrder.status) + 1]}
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* RETURN MODAL */}
      {returnModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-extrabold text-gray-800 text-lg">Record Order Return</h3>
              <button 
                onClick={() => setReturnModalOpen(false)}
                className="p-1.5 hover:bg-gray-100 rounded-xl text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-sm">
              <p className="text-xs text-gray-455">
                Select the quantity and condition of returned items. Approved restockable items will be added back to sellable stock automatically.
              </p>
              
              <div className="divide-y divide-gray-100">
                {selectedOrder.items.map((item) => {
                  const rInfo = returnItems[item.product_id] || { quantity: 0, condition: 'Restockable', notes: '' };
                  const maxQty = item.quantity;
                  
                  return (
                    <div key={item.id} className="py-4 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-gray-700">{item.product?.name}</span>
                        <span className="text-xs text-gray-400">Ordered: {maxQty} {item.unit}</span>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Return Qty</label>
                          <input
                            type="number"
                            min="0"
                            max={maxQty}
                            value={rInfo.quantity}
                            onChange={(e) => {
                              const val = Math.min(Math.max(parseInt(e.target.value) || 0, 0), maxQty);
                              setReturnItems({
                                ...returnItems,
                                [item.product_id]: { ...rInfo, quantity: val }
                              });
                            }}
                            className="mt-1 block w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-700"
                          />
                        </div>
                        
                        <div>
                          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Condition</label>
                          <select
                            value={rInfo.condition}
                            onChange={(e) => {
                              setReturnItems({
                                ...returnItems,
                                [item.product_id]: { ...rInfo, condition: e.target.value }
                              });
                            }}
                            className="mt-1 block w-full px-2 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-700 cursor-pointer"
                          >
                            <option value="Restockable">Restockable</option>
                            <option value="Damaged">Damaged</option>
                            <option value="Expired">Expired</option>
                          </select>
                        </div>
                        
                        <div>
                          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Notes</label>
                          <input
                            type="text"
                            placeholder="Reason"
                            value={rInfo.notes}
                            onChange={(e) => {
                              setReturnItems({
                                ...returnItems,
                                [item.product_id]: { ...rInfo, notes: e.target.value }
                              });
                            }}
                            className="mt-1 block w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-700"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            
            <div className="p-6 border-t border-gray-50 bg-slate-50 flex justify-end gap-2">
              <button
                onClick={() => setReturnModalOpen(false)}
                className="px-4 py-2 border border-gray-200 bg-white rounded-xl text-gray-500 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={processingReturn}
                onClick={async () => {
                  const list = Object.keys(returnItems).map(pid => {
                    const id = parseInt(pid);
                    return {
                      product_id: id,
                      quantity: returnItems[id].quantity,
                      condition: returnItems[id].condition,
                      notes: returnItems[id].notes
                    };
                  }).filter(x => x.quantity > 0);
                  
                  if (list.length === 0) {
                    showToast('Please specify a return quantity for at least one item.', 'warning');
                    return;
                  }
                  
                  setProcessingReturn(true);
                  try {
                    const created = await orderReturnService.create(selectedOrder.id, list);
                    for (const ret of created) {
                      await orderReturnService.process(ret.id, {
                        status: 'Approved',
                        refund_status: 'Refunded',
                        condition: ret.condition,
                        notes: ret.notes || ''
                      });
                    }
                    showToast('Return recorded and processed successfully!', 'success');
                    setReturnModalOpen(false);
                    const updatedOrder = await orderService.get(selectedOrder.id);
                    setSelectedOrder(updatedOrder);
                    setOrders(orders.map(o => o.id === selectedOrder.id ? updatedOrder : o));
                    fetchOrderReturns(selectedOrder.id);
                  } catch (err: any) {
                    console.error('Failed to process return:', err);
                    showToast(err.response?.data?.detail || 'Failed to process return request.', 'error');
                  } finally {
                    setProcessingReturn(false);
                  }
                }}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-2 rounded-xl text-xs shadow-md cursor-pointer"
              >
                {processingReturn ? 'Processing...' : 'Submit Return'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
export default OrderManagement;
