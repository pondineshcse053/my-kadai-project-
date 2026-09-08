import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Printer, Download, Phone, MapPin, Receipt } from 'lucide-react';
import { Order, Settings } from '../types';
import { orderService, settingsService } from '../services/api';
import { Loading } from '../components/common/Loading';
import { useToast } from '../components/common/Toast';

export const Invoice: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInvoiceData = async () => {
      if (!orderId) return;
      try {
        const [ord, sets] = await Promise.all([
          orderService.get(parseInt(orderId)),
          settingsService.get()
        ]);
        setOrder(ord);
        setSettings(sets);
      } catch (err) {
        console.error('Failed to load invoice details:', err);
        showToast('Invoice details could not be retrieved.', 'error');
        navigate('/history');
      } finally {
        setLoading(false);
      }
    };

    fetchInvoiceData();
  }, [orderId, navigate]);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return <Loading message="Generating invoice billing details..." fullScreen />;
  }

  if (!order) {
    return null;
  }

  const invoiceNumber = `INV-${new Date(order.created_at).toISOString().slice(0, 10).replace(/-/g, '')}-${order.id.toString().padStart(4, '0')}`;
  const storeName = settings?.store_name || 'Nellai Sri Sakthi Store';
  const storeAddress = settings?.store_address || '123 Gandhi Road, Adyar, Chennai - 600020';
  const storePhone = settings?.store_phone || '+91 98765 43210';
  const storeLogo = settings?.store_logo;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16 print:p-0">
      
      {/* Header Panel (Hidden on print) */}
      <div className="flex justify-between items-center bg-white border border-gray-100 p-5 rounded-3xl shadow-sm print:hidden">
        <button 
          onClick={() => navigate('/history')}
          className="inline-flex items-center gap-2 text-xs font-bold text-gray-500 hover:text-emerald-600 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Orders
        </button>

        <div className="flex gap-3">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl text-xs shadow-md transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Invoice
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white font-bold px-4 py-2 rounded-xl text-xs shadow-md transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Save PDF
          </button>
        </div>
      </div>

      {/* Main A4 Layout Invoice Body */}
      <div className="bg-white border border-gray-200/80 rounded-3xl p-8 md:p-12 shadow-sm font-semibold text-gray-600 space-y-8 print:border-none print:shadow-none print:p-0">
        
        {/* Invoice Top: Branding & Metadata */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b border-gray-100 pb-8">
          {/* Store Logo/Branding */}
          <div className="space-y-2.5">
            {storeLogo ? (
              <img src={storeLogo} alt={storeName} className="h-10 w-auto object-contain" />
            ) : (
              <span className="text-xl font-black text-gray-800 tracking-tight flex items-center gap-1.5">
                <Receipt className="w-6 h-6 text-emerald-650" />
                {storeName}
              </span>
            )}
            <p className="text-xs text-gray-400 font-bold max-w-xs leading-relaxed">
              {storeAddress}<br />
              Phone: {storePhone}
            </p>
          </div>

          {/* Invoice Header */}
          <div className="text-left sm:text-right space-y-1">
            <h1 className="text-2xl font-black text-gray-850 uppercase tracking-wide">Invoice</h1>
            <p className="text-xs text-gray-400 font-bold">
              Invoice No: <span className="font-mono text-gray-800 font-bold">{invoiceNumber}</span>
            </p>
            <p className="text-xs text-gray-400 font-bold">
              Order ID: <span className="text-gray-800 font-bold">#ORD{order.id}</span>
            </p>
            <p className="text-xs text-gray-400 font-bold">
              Date: <span className="text-gray-800 font-bold">{new Date(order.created_at).toLocaleDateString()}</span>
            </p>
          </div>
        </div>

        {/* Invoice Customer & Shipping Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 border-b border-gray-100 pb-8">
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Billed To:</h4>
            <div className="text-xs leading-relaxed">
              <p className="font-extrabold text-sm text-gray-800">{order.user?.name}</p>
              <p className="font-semibold text-gray-600 flex items-center gap-1 mt-1">
                <Phone className="w-3.5 h-3.5 text-gray-400" />
                {order.phone}
              </p>
              <p className="font-semibold text-gray-600 mt-1 flex items-start gap-1">
                <MapPin className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                <span className="whitespace-pre-line">{order.shipping_address}</span>
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Payment Details:</h4>
            <div className="text-xs leading-relaxed space-y-1.5">
              <p className="font-semibold">
                Payment Status:{' '}
                <span className={`px-2.5 py-0.5 rounded-lg font-bold ${
                  order.payment_status === 'Paid' 
                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' 
                    : 'bg-amber-50 text-amber-600 border border-amber-100'
                }`}>
                  {order.payment_status}
                </span>
              </p>
              <p className="font-semibold">
                Delivery Status:{' '}
                <span className="font-bold text-gray-800">{order.status}</span>
              </p>
              {order.estimated_delivery_time && (
                <p className="font-semibold">
                  Est. Delivery Time: <span className="font-bold text-gray-800">{order.estimated_delivery_time}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Invoice Item Table */}
        <div className="space-y-4">
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Itemized Breakdown</h4>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-medium text-gray-500">
              <thead>
                <tr className="text-[10px] font-bold text-gray-400 uppercase tracking-wider border-b border-gray-200 pb-2">
                  <th className="py-3 pl-1">Description</th>
                  <th className="py-3 text-center">Quantity</th>
                  <th className="py-3 text-right">Unit Price</th>
                  <th className="py-3 pr-1 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-4 pl-1 font-bold text-gray-850">
                      {item.product?.name || 'Unknown Product'}
                      <span className="text-[10px] text-gray-400 block font-semibold mt-0.5">
                        Unit: {item.unit}
                      </span>
                    </td>
                    <td className="py-4 text-center text-gray-700 font-bold">{item.quantity}</td>
                    <td className="py-4 text-right text-gray-700 font-bold">₹{item.price.toFixed(2)}</td>
                    <td className="py-4 pr-1 text-right font-extrabold text-gray-850">
                      ₹{(item.price * item.quantity).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Invoice Totals Breakdown */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-t border-gray-100 pt-8">
          {/* Note section */}
          <div className="max-w-xs text-[10px] text-gray-400 space-y-1 mt-1 leading-normal font-bold">
            <p>TERMS & CONDITIONS:</p>
            <p>1. All groceries packing standards followed closely.</p>
            <p>2. In case of unsatisfactory products, replacements can be requested within 24 hours of delivery.</p>
          </div>

          {/* Pricing calculations */}
          <div className="w-full sm:w-64 text-xs font-semibold space-y-3.5">
            <div className="flex justify-between">
              <span>Original Subtotal</span>
              <span className="font-bold text-gray-800">₹{order.total_amount.toFixed(2)}</span>
            </div>
            
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>Coupon Discount {order.coupon_code && `(${order.coupon_code})`}</span>
                <span>- ₹{order.discount_amount.toFixed(2)}</span>
              </div>
            )}

            <div className="flex justify-between">
              <span>Delivery Charge</span>
              {(order.delivery_charge ?? 0) > 0 ? (
                <span className="font-bold text-gray-800">₹{(order.delivery_charge ?? 0).toFixed(2)}</span>
              ) : (
                <span className="text-emerald-600 font-extrabold">FREE</span>
              )}
            </div>

            <div className="border-t border-gray-200 pt-3 flex justify-between text-sm font-black text-gray-850">
              <span>Final Total</span>
              <span className="text-base text-emerald-700 font-black">₹{order.final_amount.toFixed(2)}</span>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};

export default Invoice;
