import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  TrendingUp, Sparkles, AlertTriangle, CheckCircle2, 
  HelpCircle, RefreshCw, ShoppingBag, Search,
  ArrowUpRight, ArrowDownRight, Layers, BarChart2
} from 'lucide-react';
import { analyticsService, categoryService } from '../../services/api';
import { SalesPredictionItem, Category } from '../../types';
import { useToast } from '../../components/common/Toast';

export const SalesPrediction: React.FC = () => {
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [predictions, setPredictions] = useState<SalesPredictionItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [horizonDays, setHorizonDays] = useState<number>(7);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [insufficientNotice, setInsufficientNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchPredictions();
    fetchCategories();
  }, [selectedCategory, horizonDays]);

  const fetchPredictions = async () => {
    try {
      setLoading(true);
      const res = await analyticsService.getSalesPrediction(selectedCategory || undefined, horizonDays);
      setPredictions(res.predictions);
      setInsufficientNotice(res.insufficient_data_notice || null);
    } catch (err: any) {
      addToast('error', err.response?.data?.detail || 'Failed to load sales predictions');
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

  const filteredPredictions = predictions.filter((p) => 
    p.product_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.category_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const highDemandCount = predictions.filter((p) => p.demand_trend === 'HIGH DEMAND').length;
  const totalProjectedUnits = predictions.reduce((acc, p) => acc + (horizonDays === 7 ? p.predicted_7d_demand : (horizonDays === 14 ? p.predicted_14d_demand : p.predicted_30d_demand)), 0);
  const totalRecommendedProcurement = predictions.reduce((acc, p) => acc + p.recommended_purchase_qty, 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-xl border border-indigo-900/40 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="bg-indigo-500/20 text-indigo-300 text-xs font-bold px-2.5 py-1 rounded-full border border-indigo-500/30 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> AI DEMAND FORECASTING
              </span>
              <span className="text-xs text-indigo-200/70">Database Empirical Velocity Model</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white mt-1">
              AI Sales & Demand Prediction
            </h1>
            <p className="text-slate-300 text-xs mt-1 max-w-xl">
              Forecast upcoming customer demand based on historical transaction volume, velocity acceleration, and purchase cycles.
            </p>
          </div>

          {/* Time Horizon Selector */}
          <div className="flex items-center gap-1 bg-slate-800/90 p-1 rounded-xl border border-indigo-500/20 shadow-inner">
            {[
              { days: 7, label: '7-Day Forecast' },
              { days: 14, label: '14-Day Forecast' },
              { days: 30, label: '30-Day Forecast' },
            ].map((h) => (
              <button
                key={h.days}
                onClick={() => setHorizonDays(h.days)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  horizonDays === h.days
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {h.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>TOTAL PRODUCTS ANALYZED</span>
            <Layers className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{predictions.length}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Active catalog items evaluated</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>HIGH DEMAND ITEMS</span>
            <TrendingUp className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-600 mt-2">{highDemandCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Demand exceeds current inventory</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>PROJECTED {horizonDays}-DAY DEMAND</span>
            <BarChart2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-600 mt-2">{totalProjectedUnits.toFixed(0)} units</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Estimated total unit sales</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>RECOMMENDED PROCUREMENT</span>
            <ShoppingBag className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-indigo-600 mt-2">{totalRecommendedProcurement} units</p>
          <p className="text-[11px] text-slate-400 mt-0.5">To prevent stockouts & meet buffer</p>
        </div>
      </div>

      {/* Notice for Insufficient Data */}
      {insufficientNotice && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-center gap-3 text-xs">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <div>
            <p className="font-bold">Empirical Data Verification Notice</p>
            <p className="text-amber-700">
              {insufficientNotice} Predictions are computed solely on verified order records without synthetic hallucinations.
            </p>
          </div>
        </div>
      )}

      {/* Filters & Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter product by name or category..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto">
          <button
            onClick={() => setSelectedCategory(null)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              selectedCategory === null
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Prediction Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-600" /> Forecast Analysis Table
          </h3>
          <button
            onClick={fetchPredictions}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400">
            <RefreshCw className="w-7 h-7 animate-spin text-indigo-600 mb-2" />
            <p className="text-xs font-semibold">Running statistical forecasting algorithms...</p>
          </div>
        ) : filteredPredictions.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <HelpCircle className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">No predictions matching filter</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Product Details</th>
                  <th className="py-3.5 px-4">Current Stock</th>
                  <th className="py-3.5 px-4">Recent Sales (7d / 30d)</th>
                  <th className="py-3.5 px-4">Predicted {horizonDays}D Demand</th>
                  <th className="py-3.5 px-4">Demand Trend</th>
                  <th className="py-3.5 px-4">Confidence</th>
                  <th className="py-3.5 px-4">Recommended Reorder</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                {filteredPredictions.map((pred) => {
                  const demandVal = horizonDays === 7 ? pred.predicted_7d_demand : (horizonDays === 14 ? pred.predicted_14d_demand : pred.predicted_30d_demand);
                  return (
                    <tr key={pred.product_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-xs">{pred.product_name}</div>
                        <div className="text-[11px] text-slate-400">{pred.category_name} • {pred.unit}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                          pred.current_stock <= 0 
                            ? 'bg-rose-100 text-rose-700'
                            : (pred.expected_shortage_7d > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-800')
                        }`}>
                          {pred.current_stock} {pred.unit}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="text-slate-900 font-semibold">{pred.historical_sales_7d}</span>
                        <span className="text-slate-400 text-[11px]"> / {pred.historical_sales_30d} {pred.unit}</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-black text-slate-900 text-sm">
                          {demandVal} {pred.unit}
                        </div>
                        {pred.expected_shortage_7d > 0 && (
                          <div className="text-[10px] font-bold text-rose-600 flex items-center gap-0.5 mt-0.5">
                            <AlertTriangle className="w-3 h-3" /> Shortage: -{pred.expected_shortage_7d} {pred.unit}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {pred.demand_trend === 'HIGH DEMAND' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">
                            <ArrowUpRight className="w-3 h-3 text-rose-600" /> HIGH DEMAND
                          </span>
                        ) : pred.demand_trend === 'STOCK SUFFICIENT' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> STOCK SUFFICIENT
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                            <ArrowDownRight className="w-3 h-3 text-slate-400" /> LOW DEMAND
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {pred.insufficient_data ? (
                          <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                            Insufficient Data
                          </span>
                        ) : (
                          <div>
                            <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
                              <span>{pred.confidence_score}</span>
                              <span>{pred.confidence_percentage}%</span>
                            </div>
                            <div className="w-20 bg-slate-100 h-1.5 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${
                                  pred.confidence_percentage >= 80 ? 'bg-emerald-500' : (pred.confidence_percentage >= 50 ? 'bg-amber-500' : 'bg-slate-400')
                                }`} 
                                style={{ width: `${pred.confidence_percentage}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {pred.recommended_purchase_qty > 0 ? (
                          <span className="font-black text-indigo-700 text-sm">
                            +{pred.recommended_purchase_qty} {pred.unit}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs font-semibold">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {pred.recommended_purchase_qty > 0 ? (
                          <button
                            onClick={() => navigate('/admin/purchases/new')}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer inline-flex items-center gap-1"
                          >
                            <ShoppingBag className="w-3 h-3" /> Reorder
                          </button>
                        ) : (
                          <button
                            onClick={() => navigate('/admin/purchases/new')}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                          >
                            Procure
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

export default SalesPrediction;
