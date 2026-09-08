import React from 'react';
import { Package, Clock, Truck, CheckCircle2, ChevronRight } from 'lucide-react';
import { ChatOrderItem } from '../../../types';
import { Link } from 'react-router-dom';

interface OrderStatusCardProps {
  order: ChatOrderItem;
}

const STATUS_STEPS = ['Pending', 'Confirmed', 'Packed', 'Out for Delivery', 'Delivered'];

export const OrderStatusCard: React.FC<OrderStatusCardProps> = ({ order }) => {
  const currentStepIndex = STATUS_STEPS.indexOf(order.status) !== -1 
    ? STATUS_STEPS.indexOf(order.status) 
    : 0;

  const getStatusBadgeClass = (status: string) => {
    switch (status.toLowerCase()) {
      case 'delivered':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'out for delivery':
        return 'bg-indigo-100 text-indigo-800 border-indigo-300';
      case 'packed':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'confirmed':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      default:
        return 'bg-amber-100 text-amber-800 border-amber-300';
    }
  };

  return (
    <div className="bg-white rounded-xl border border-emerald-100 shadow-sm overflow-hidden w-full max-w-[320px] flex-shrink-0 my-2">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-50 to-teal-50 px-3.5 py-2.5 border-b border-emerald-100 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Package className="w-4 h-4 text-emerald-700" />
          <span className="font-extrabold text-xs text-gray-900">{order.order_id}</span>
        </div>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getStatusBadgeClass(order.status)}`}>
          {order.status}
        </span>
      </div>

      {/* Progress Timeline */}
      <div className="px-3.5 py-3 border-b border-gray-50 bg-gray-50/40">
        <div className="flex items-center justify-between relative">
          <div className="absolute top-1/2 left-3 right-3 h-0.5 bg-gray-200 -translate-y-1/2 z-0" />
          <div 
            className="absolute top-1/2 left-3 h-0.5 bg-emerald-500 -translate-y-1/2 z-0 transition-all duration-500" 
            style={{ width: `${(currentStepIndex / (STATUS_STEPS.length - 1)) * 90}%` }}
          />

          {STATUS_STEPS.map((step, idx) => {
            const isCompleted = idx <= currentStepIndex;
            return (
              <div key={step} className="relative z-10 flex flex-col items-center">
                <div className={`w-4 h-4 rounded-full flex items-center justify-center transition-all ${
                  isCompleted 
                    ? 'bg-emerald-600 text-white ring-2 ring-emerald-100' 
                    : 'bg-white border-2 border-gray-300 text-transparent'
                }`}>
                  {isCompleted && <CheckCircle2 className="w-2.5 h-2.5" />}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-between items-center text-[9px] text-gray-500 font-medium mt-1.5 px-1">
          <span>Placed</span>
          <span>Packed</span>
          <span>Delivered</span>
        </div>
      </div>

      {/* Order Info & Items */}
      <div className="p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-500 flex items-center gap-1">
            <Clock className="w-3 h-3 text-gray-400" /> Order Date
          </span>
          <span className="font-semibold text-gray-800">{order.created_at}</span>
        </div>

        {order.estimated_delivery_time && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500 flex items-center gap-1">
              <Truck className="w-3 h-3 text-emerald-600" /> Expected Delivery
            </span>
            <span className="font-bold text-emerald-800">{order.estimated_delivery_time}</span>
          </div>
        )}

        {/* Ordered items summary */}
        <div className="pt-2 border-t border-gray-100">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
            Items ({order.items_count})
          </p>
          <div className="space-y-0.5">
            {order.items_summary.slice(0, 3).map((item, i) => (
              <p key={i} className="text-xs text-gray-700 truncate">
                • {item}
              </p>
            ))}
            {order.items_summary.length > 3 && (
              <p className="text-[10px] text-gray-400 italic">
                +{order.items_summary.length - 3} more items
              </p>
            )}
          </div>
        </div>

        {/* Total & Link */}
        <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-gray-400 block">Total Amount</span>
            <span className="text-sm font-extrabold text-emerald-800">
              ₹{order.final_amount.toFixed(2)}
            </span>
          </div>

          <Link
            to="/order-history"
            className="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
          >
            Full Details <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
