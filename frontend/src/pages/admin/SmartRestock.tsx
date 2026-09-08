import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  AlertCircle, CheckCircle2, Clock, ShoppingBag, 
  RefreshCw, Layers, CheckSquare,
  Square, Sparkles, Building2
} from 'lucide-react';
import { analyticsService, categoryService } from '../../services/api';
import { SmartRestockItem, Category } from '../../types';
import { useToast } from '../../components/common/Toast';

export const SmartRestock: React.FC = () => {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [items, setItems] = useState<SmartRestockItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [urgencyFilter, setUrgencyFilter] = useState<string | null>(null);
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  // Summary counts
  const [orderNowCount, setOrderNowCount] = useState(0);
  const [orderSoonCount, setOrderSoonCount] = useState(0);
  const [stockSufficientCount, setStockSufficientCount] = useState(0);
  const [totalEstimatedCost, setTotalEstimatedCost] = useState(0);

  useEffect(() => {
    fetchRestockData();
    fetchCategories();
  }, [selectedCategory, urgencyFilter]);

  const fetchRestockData = async () => {
    try {
      setLoading(true);
      const res = await analyticsService.getSmartRestock(
        selectedCategory || undefined,
        urgencyFilter || undefined
      );
      setItems(res.items);
      setOrderNowCount(res.order_now_count);
      setOrderSoonCount(res.order_soon_count);
      setStockSufficientCount(res.stock_sufficient_count);
      setTotalEstimatedCost(res.total_estimated_cost);

      // Auto-select ORDER_NOW items by default if none selected yet
      if (selectedProductIds.length === 0) {
        const criticalIds = res.items
          .filter((i) => i.recommendation_level === 'ORDER_NOW')
          .map((i) => i.product_id);
        setSelectedProductIds(criticalIds);
      }
    } catch (err: any) {
      addToast('error', err.response?.data?.detail || 'Failed to load restock recommendations');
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

  // Checkbox toggle
  const toggleSelect = (id: number) => {
    setSelectedProductIds((prev) => 
      prev.includes(id) ? prev.filter((pId) => pId !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    if (selectedProductIds.length === items.length) {
      setSelectedProductIds([]);
    } else {
      setSelectedProductIds(items.map((i) => i.product_id));
    }
  };

  // Transition to PO creation
  const handleCreatePurchaseOrder = () => {
    if (selectedProductIds.length === 0) {
      addToast('error', 'Select at least one product to generate a purchase order');
      return;
    }
    // Navigate to PO Creation page
    navigate('/admin/purchases/new');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-rose-950/70 to-slate-900 text-white rounded-2xl p-6 shadow-xl border border-rose-900/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-rose-500/20 text-rose-300 text-xs font-bold px-2.5 py-1 rounded-full border border-rose-500/30 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> SMART RESTOCK ENGINE
            </span>
            <span className="text-xs text-rose-200/70">Lead-Time & Consumption Analytics</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white mt-1">
            Smart Restock Recommendations
          </h1>
          <p className="text-slate-300 text-xs mt-1 max-w-xl">
            Proactive replenishment system monitoring daily consumption velocity, safety stock thresholds, and supplier lead times.
          </p>
        </div>

        {/* Action Button */}
        <button
          onClick={handleCreatePurchaseOrder}
          disabled={selectedProductIds.length === 0}
          className="px-5 py-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white rounded-xl font-black text-xs tracking-wide shadow-lg shadow-rose-600/20 flex items-center gap-2 transition-all cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4" />
          CREATE PURCHASE ORDER ({selectedProductIds.length} ITEMS)
        </button>
      </div>

      {/* KPI Urgency Filter Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <button
          onClick={() => setUrgencyFilter(null)}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            urgencyFilter === null
              ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-slate-900/20'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold opacity-80">
            <span>ALL PRODUCTS</span>
            <Layers className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black mt-2">{items.length}</p>
          <p className="text-[11px] opacity-70 mt-0.5">Total evaluated catalog</p>
        </button>

        <button
          onClick={() => setUrgencyFilter('ORDER_NOW')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            urgencyFilter === 'ORDER_NOW'
              ? 'bg-rose-600 text-white border-rose-600 shadow-md ring-2 ring-rose-600/20'
              : 'bg-rose-50/50 text-rose-900 border-rose-200 hover:bg-rose-100/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5">🔴 ORDER NOW</span>
            <AlertCircle className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black mt-2">{orderNowCount}</p>
          <p className="text-[11px] opacity-80 mt-0.5">Critical (stock &lt; 3 days buffer)</p>
        </button>

        <button
          onClick={() => setUrgencyFilter('ORDER_SOON')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            urgencyFilter === 'ORDER_SOON'
              ? 'bg-amber-600 text-white border-amber-600 shadow-md ring-2 ring-amber-600/20'
              : 'bg-amber-50/50 text-amber-900 border-amber-200 hover:bg-amber-100/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5">🟠 ORDER SOON</span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black mt-2">{orderSoonCount}</p>
          <p className="text-[11px] opacity-80 mt-0.5">Upcoming (stock &lt; 7 days buffer)</p>
        </button>

        <button
          onClick={() => setUrgencyFilter('STOCK_SUFFICIENT')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            urgencyFilter === 'STOCK_SUFFICIENT'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-md ring-2 ring-emerald-600/20'
              : 'bg-emerald-50/50 text-emerald-900 border-emerald-200 hover:bg-emerald-100/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5">🟢 STOCK SUFFICIENT</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black mt-2">{stockSufficientCount}</p>
          <p className="text-[11px] opacity-80 mt-0.5">Healthy inventory levels</p>
        </button>
      </div>

      {/* Category Pills Bar */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-1.5 overflow-x-auto">
        <button
          onClick={() => setSelectedCategory(null)}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
            selectedCategory === null ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          All Categories
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedCategory(c.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
              selectedCategory === c.id ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        
        {/* Table Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={selectAll}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              {selectedProductIds.length === items.length && items.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-rose-600" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              Select All ({selectedProductIds.length}/{items.length})
            </button>

            {selectedProductIds.length > 0 && (
              <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                {selectedProductIds.length} items marked for PO
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-400">Total Est. Cost:</span>
            <span className="text-sm font-black text-slate-900">₹{totalEstimatedCost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            <button
              onClick={fetchRestockData}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer ml-2"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400">
            <RefreshCw className="w-7 h-7 animate-spin text-rose-600 mb-2" />
            <p className="text-xs font-semibold">Analyzing stock runout rates & lead times...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500" />
            <p className="text-sm font-bold text-slate-800">No restock recommendations in this view</p>
            <p className="text-xs">Inventory levels match your selected filter criteria.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4 w-10">Select</th>
                  <th className="py-3.5 px-4">Product Details</th>
                  <th className="py-3.5 px-4">Current Stock</th>
                  <th className="py-3.5 px-4">Avg Daily Sales</th>
                  <th className="py-3.5 px-4">Estimated Days of Stock</th>
                  <th className="py-3.5 px-4">Recommendation</th>
                  <th className="py-3.5 px-4">Suggested Qty</th>
                  <th className="py-3.5 px-4">Preferred Supplier</th>
                  <th className="py-3.5 px-4 text-right">Est. Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                {items.map((item) => {
                  const isSelected = selectedProductIds.includes(item.product_id);
                  const isCritical = item.recommendation_level === 'ORDER_NOW';
                  const isWarning = item.recommendation_level === 'ORDER_SOON';

                  return (
                    <tr 
                      key={item.product_id} 
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isSelected ? 'bg-rose-50/30' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => toggleSelect(item.product_id)}
                          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-rose-600" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300" />
                          )}
                        </button>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-xs">{item.product_name}</div>
                        <div className="text-[11px] text-slate-400">
                          {item.category_name} • Min: {item.minimum_stock} {item.unit}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`font-black px-2 py-0.5 rounded text-xs ${
                          item.current_stock <= 0 
                            ? 'bg-rose-100 text-rose-800'
                            : (item.current_stock < item.minimum_stock ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-800')
                        }`}>
                          {item.current_stock} {item.unit}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-900">{item.average_daily_sales}</span>
                        <span className="text-[11px] text-slate-400"> {item.unit}/day</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className={`font-black text-xs inline-flex items-center gap-1 ${
                          item.estimated_days_of_stock <= 3 
                            ? 'text-rose-600' 
                            : (item.estimated_days_of_stock <= 7 ? 'text-amber-600' : 'text-slate-600')
                        }`}>
                          {item.estimated_days_of_stock >= 900 ? '90+ days' : `${item.estimated_days_of_stock} days`}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black border ${
                          isCritical
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : (isWarning ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200')
                        }`}>
                          {item.recommendation_label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {item.recommended_order_quantity > 0 ? (
                          <span className="font-black text-rose-700 text-sm">
                            +{item.recommended_order_quantity} {item.unit}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {item.preferred_supplier_name ? (
                          <div className="flex items-center gap-1 text-slate-700 text-xs font-semibold">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            <span className="truncate max-w-[130px]">{item.preferred_supplier_name}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Any Active Supplier</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-black text-slate-900">
                        {item.estimated_order_cost > 0 ? (
                          <span>₹{item.estimated_order_cost.toFixed(2)}</span>
                        ) : (
                          <span className="text-slate-400 font-normal">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default SmartRestock;
