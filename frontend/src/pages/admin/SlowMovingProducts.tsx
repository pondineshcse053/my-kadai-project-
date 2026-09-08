import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Clock, AlertTriangle, Tag, RefreshCw, 
  Search, TrendingDown, DollarSign, Sparkles,
  CheckCircle2
} from 'lucide-react';
import { analyticsService, categoryService } from '../../services/api';
import { SlowMovingProductItem, Category } from '../../types';
import { useToast } from '../../components/common/Toast';

export const SlowMovingProducts: React.FC = () => {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [products, setProducts] = useState<SlowMovingProductItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  // Summary counts
  const [slowCount, setSlowCount] = useState(0);
  const [noSalesCount, setNoSalesCount] = useState(0);
  const [stagnantValue, setStagnantValue] = useState(0);

  useEffect(() => {
    fetchSlowMovingData();
    fetchCategories();
  }, [periodDays, selectedCategory]);

  const fetchSlowMovingData = async () => {
    try {
      setLoading(true);
      const res = await analyticsService.getSlowMoving(periodDays, selectedCategory || undefined);
      setProducts(res.products);
      setSlowCount(res.slow_moving_count);
      setNoSalesCount(res.no_sales_count);
      setStagnantValue(res.total_stagnant_stock_value);
    } catch (err: any) {
      addToast('error', err.response?.data?.detail || 'Failed to load slow-moving analysis');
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

  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.product_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.category_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = !statusFilter || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-amber-950/60 to-slate-900 text-white rounded-2xl p-6 shadow-xl border border-amber-900/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-amber-500/20 text-amber-300 text-xs font-bold px-2.5 py-1 rounded-full border border-amber-500/30 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> INVENTORY VELOCITY AUDIT
            </span>
            <span className="text-xs text-amber-200/70">Capital Liquidation & Clearance Strategy</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white mt-1">
            Slow-Moving Products Analysis
          </h1>
          <p className="text-slate-300 text-xs mt-1 max-w-xl">
            Identify dead or stagnant stock tying up working capital. Generate promotional flash offers and combo strategies to accelerate clearance.
          </p>
        </div>

        {/* Configurable Period Selector */}
        <div className="flex items-center gap-1 bg-slate-800/90 p-1 rounded-xl border border-amber-500/20 shadow-inner">
          {[7, 30, 60, 90].map((days) => (
            <button
              key={days}
              onClick={() => setPeriodDays(days)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                periodDays === days
                  ? 'bg-amber-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {days} Days
            </button>
          ))}
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>LOCKED STAGNANT CAPITAL</span>
            <DollarSign className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-700 mt-2">
            ₹{stagnantValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Tied up in low-velocity inventory</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>ZERO SALES PRODUCTS</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-black text-rose-600 mt-2">{noSalesCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">0 units sold in last {periodDays} days</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>SLOW-MOVING PRODUCTS</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 mt-2">{slowCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Sub-optimal consumption velocity</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>HEALTHY TURNOVER RATIO</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-600 mt-2">
            {products.length > 0 
              ? `${Math.round(((products.length - (slowCount + noSalesCount)) / products.length) * 100)}%` 
              : '100%'}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Active catalogue moving regularly</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search stagnant product..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:bg-white"
            />
          </div>

          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto">
            {[
              { id: null, label: 'All Items' },
              { id: 'No Sales', label: 'Zero Sales', count: noSalesCount },
              { id: 'Slow Moving', label: 'Slow Moving', count: slowCount },
              { id: 'Normal', label: 'Normal' },
              { id: 'Fast Moving', label: 'Fast Moving' },
            ].map((st) => (
              <button
                key={st.label}
                onClick={() => setStatusFilter(st.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  statusFilter === st.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
              >
                {st.label} {st.count !== undefined && st.count > 0 ? `(${st.count})` : ''}
              </button>
            ))}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100">
          <button
            onClick={() => setSelectedCategory(null)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
              selectedCategory === null ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCategory(c.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                selectedCategory === c.id ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-amber-600" /> Stagnant Stock & Recommendation Matrix
          </h3>
          <button
            onClick={fetchSlowMovingData}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400">
            <RefreshCw className="w-7 h-7 animate-spin text-amber-600 mb-2" />
            <p className="text-xs font-semibold">Auditing inventory velocity across database transactions...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500" />
            <p className="text-sm font-bold text-slate-800">No products found in this category/status</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">Current Stock</th>
                  <th className="py-3.5 px-4">Locked Value</th>
                  <th className="py-3.5 px-4">Sold in {periodDays}D</th>
                  <th className="py-3.5 px-4">Last Sale</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Recommended Strategy</th>
                  <th className="py-3.5 px-4 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                {filteredProducts.map((p) => {
                  const isZero = p.status === 'No Sales';
                  const isSlow = p.status === 'Slow Moving';

                  return (
                    <tr key={p.product_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-xs">{p.product_name}</div>
                        <div className="text-[11px] text-slate-400">{p.category_name} • {p.unit}</div>
                      </td>

                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {p.current_stock} {p.unit}
                      </td>

                      <td className="py-3.5 px-4 font-black text-slate-900">
                        ₹{p.stock_value.toFixed(2)}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`font-bold ${isZero ? 'text-rose-600' : (isSlow ? 'text-amber-600' : 'text-slate-900')}`}>
                          {p.units_sold_in_period} {p.unit}
                        </span>
                        {p.revenue_in_period > 0 && (
                          <div className="text-[10px] text-slate-400 font-normal">₹{p.revenue_in_period.toFixed(2)}</div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {p.days_since_last_sale !== null ? (
                          <div>
                            <span className="font-semibold text-slate-700">{p.days_since_last_sale} days ago</span>
                            <div className="text-[10px] text-slate-400">{p.last_sale_date}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">No sales recorded</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black border ${
                          isZero
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : (isSlow ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200')
                        }`}>
                          {p.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-bold text-slate-800 text-[11px]">{p.recommended_action}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1" title={p.recommendation_details}>
                          {p.recommendation_details}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {isZero || isSlow ? (
                          <button
                            onClick={() => navigate('/admin/offers')}
                            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer inline-flex items-center gap-1"
                          >
                            <Tag className="w-3 h-3" /> Create Offer
                          </button>
                        ) : (
                          <button
                            onClick={() => navigate('/admin/stock')}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            Audit Stock
                          </button>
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

export default SlowMovingProducts;
