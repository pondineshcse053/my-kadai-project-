import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  TrendingUp, ArrowLeft, DollarSign, Activity, Percent, 
  ArrowUpRight, BarChart, ChevronRight, 
  Store, Globe, Layers, ShieldCheck
} from 'lucide-react';
import { DetailedProfitLossResponse } from '../../types';
import { reportService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const ProfitLossManagement: React.FC = () => {
  const [summary, setSummary] = useState<DetailedProfitLossResponse | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Date Filters (default: current month start to today)
  const getInitialDates = () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = today.getMonth();
    const firstDay = new Date(y, m, 1).toISOString().slice(0, 10);
    const todayStr = today.toISOString().slice(0, 10);
    return { firstDay, todayStr };
  };

  const { firstDay, todayStr } = getInitialDates();
  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(todayStr);

  const { addToast } = useToast();
  const navigate = useNavigate();

  const loadSummary = async () => {
    setLoading(true);
    try {
      const data = await reportService.getProfitLoss(startDate, endDate);
      setSummary(data);
    } catch (err: any) {
      console.error('Failed to load P&L summary:', err);
      addToast('error', 'Failed to retrieve profit & loss summary metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, []);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (startDate && endDate && startDate > endDate) {
      addToast('error', 'Start Date cannot be later than End Date.');
      return;
    }
    loadSummary();
  };

  if (loading && !summary) {
    return <Loading message="Computing profit margins & channel breakdown..." />;
  }

  // Fallback defaults
  const revenue = summary?.sales_revenue || 0;
  const posSales = summary?.pos_sales || 0;
  const onlineSales = summary?.online_sales || 0;
  const posOrders = summary?.pos_orders_count || 0;
  const onlineOrders = summary?.online_orders_count || 0;
  const totalOrders = summary?.total_orders_count || 0;
  const cost = summary?.product_cost || 0;
  const grossProfit = summary?.gross_profit || 0;
  const marginPercent = summary?.profit_margin_percent || 0;
  const avgOrderVal = summary?.average_order_value || 0;

  // SVG Gauge details
  const r = 40;
  const circumference = 2 * Math.PI * r;
  const strokeDashoffset = circumference - (Math.min(Math.max(marginPercent, 0), 100) / 100) * circumference;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-slate-200 p-6 rounded-3xl shadow-sm">
        <div className="space-y-1">
          <button
            onClick={() => navigate('/admin')}
            className="flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-emerald-600 transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </button>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-emerald-600" />
            Unified Profit & Loss Analytics
          </h1>
          <p className="text-xs text-slate-400">
            Real-time reconciliation of physical POS counter sales and online orders against product acquisition costs
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1 rounded-xl border border-emerald-200 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Zero Double-Counting
          </span>
        </div>
      </div>

      {/* Date Range Selector Form */}
      <form onSubmit={handleFilterSubmit} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-end gap-4">
        <div className="flex-1 grid grid-cols-2 gap-4 w-full">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Start Date</span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:bg-white"
            />
          </div>
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase">End Date</span>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:bg-white"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md transition-colors cursor-pointer w-full sm:w-auto"
        >
          Recalculate
        </button>
      </form>

      {/* Channel Breakdown Cards (POS vs Online) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* POS Sales */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-indigo-700">
              <Store className="w-4 h-4" /> POS COUNTER SALES
            </span>
            <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded text-[10px]">
              {posOrders} Bills
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">₹{posSales.toFixed(2)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {revenue > 0 ? `${((posSales / revenue) * 100).toFixed(1)}% of total revenue` : '0%'}
          </p>
        </div>

        {/* Online Orders */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-emerald-700">
              <Globe className="w-4 h-4" /> ONLINE WEBSITE ORDERS
            </span>
            <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded text-[10px]">
              {onlineOrders} Orders
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">₹{onlineSales.toFixed(2)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {revenue > 0 ? `${((onlineSales / revenue) * 100).toFixed(1)}% of total revenue` : '0%'}
          </p>
        </div>

        {/* Combined Orders & AOV */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-slate-700">
              <Layers className="w-4 h-4" /> AVERAGE ORDER VALUE
            </span>
            <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px]">
              {totalOrders} Total Sales
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">₹{avgOrderVal.toFixed(2)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Combined average ticket size</p>
        </div>
      </div>

      {/* Summary Grid & Custom Gauge Chart */}
      {loading ? (
        <Loading message="Recalculating figures..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Detailed Numbers */}
          <div className="space-y-4 lg:col-span-2">
            
            {/* Combined Sales Revenue */}
            <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl">
                  <Activity className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-400 block uppercase tracking-wider">
                    Total Gross Revenue (POS + Online)
                  </span>
                  <span className="text-xl font-black text-slate-900">₹{revenue.toFixed(2)}</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Sum of all completed customer transactions</span>
                </div>
              </div>
              <ArrowUpRight className="w-5 h-5 text-emerald-500" />
            </div>

            {/* Product Costs */}
            <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3.5 bg-blue-50 text-blue-600 rounded-2xl">
                  <DollarSign className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-400 block uppercase tracking-wider">
                    Cost of Goods Sold (COGS)
                  </span>
                  <span className="text-xl font-black text-slate-900">₹{cost.toFixed(2)}</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Calculated from purchase snapshots at time of sale</span>
                </div>
              </div>
              <span className="text-xs bg-slate-100 text-slate-500 font-bold px-2 py-0.5 rounded">Deduction</span>
            </div>

            {/* Net Gross Profit */}
            <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`p-3.5 rounded-2xl ${grossProfit >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                  <TrendingUp className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-400 block uppercase tracking-wider">
                    Net Gross Profit
                  </span>
                  <span className={`text-xl font-black ${grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    ₹{grossProfit.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Surplus gross earnings remaining</span>
                </div>
              </div>
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${grossProfit >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                {grossProfit >= 0 ? 'SURPLUS' : 'DEFICIT'}
              </span>
            </div>

          </div>

          {/* SVG Margin Gauge */}
          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-xs flex flex-col items-center justify-center space-y-4 lg:col-span-1">
            <h3 className="font-extrabold text-slate-800 text-sm w-full text-left border-b border-slate-100 pb-3 flex items-center gap-1.5">
              <Percent className="w-4.5 h-4.5 text-emerald-600" />
              Store Profit Margin Gauge
            </h3>

            <div className="relative flex items-center justify-center w-40 h-40">
              <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke="#f1f5f9"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke={marginPercent >= 15 ? '#10b981' : marginPercent > 5 ? '#f59e0b' : '#ef4444'}
                  strokeWidth="8"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute text-center">
                <span className="text-2xl font-black text-slate-900 block">{marginPercent.toFixed(1)}%</span>
                <span className="text-[9px] text-slate-400 uppercase font-bold block mt-0.5">Gross Margin</span>
              </div>
            </div>

            <div className="text-center text-xs font-semibold text-slate-500 max-w-[220px] leading-relaxed">
              {marginPercent >= 15 ? (
                <span className="text-emerald-700">Healthy store margin! Operating well above procurement costs.</span>
              ) : marginPercent > 5 ? (
                <span className="text-amber-600">Moderate store margin. Consider review on items costs.</span>
              ) : (
                <span className="text-rose-600">Critical low margin! Review retail markups or purchase prices.</span>
              )}
            </div>
          </div>

        </div>
      )}

      {/* Reports Navigation Bar */}
      <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h4 className="font-extrabold text-sm flex items-center gap-1.5 text-white">
            <BarChart className="w-4 h-4 text-emerald-400" /> Need granular product & supplier reports?
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Audit item-level profitability, sales turnover velocity, and supplier procurement ledgers.
          </p>
        </div>
        <button
          onClick={() => navigate('/admin/reports')}
          className="flex items-center gap-1 text-xs font-bold text-emerald-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl px-4 py-2.5 cursor-pointer transition-colors"
        >
          View Advanced Reports <ChevronRight className="w-4 h-4" />
        </button>
      </div>

    </div>
  );
};

export default ProfitLossManagement;
