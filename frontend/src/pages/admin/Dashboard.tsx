import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  IndianRupee, ShoppingCart, FolderTree, 
  AlertTriangle, TrendingUp, Calendar, Inbox, Plus, Clock, AlertCircle, Users, BarChart3, ChevronRight, Activity,
  Briefcase, ShoppingBag, Coins, Percent
} from 'lucide-react';
import { adminService, analyticsService } from '../../services/api';
import { AdvancedDashboardStats, SmartInsightsResponse } from '../../types';
import { StatsCard } from '../../components/admin/StatsCard';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';
import { Sparkles, Zap, Bot } from 'lucide-react';

export const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<AdvancedDashboardStats | null>(null);
  const [insights, setInsights] = useState<SmartInsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [advancedStats, smartInsights] = await Promise.all([
          adminService.getAdvancedStats(),
          analyticsService.getSmartInsights().catch(() => null)
        ]);
        setStats(advancedStats);
        setInsights(smartInsights);
      } catch (err: any) {
        console.error('Failed to load dashboard statistics:', err);
        showToast('Access denied or failed to load advanced store statistics.', 'error');
        navigate('/');
      } finally {
        setLoading(false);
      }
    };
    loadStats();
  }, [navigate]);

  if (loading) {
    return <Loading message="Preparing advanced management statistics dashboard..." fullScreen />;
  }

  if (!stats) return null;

  // SVG Chart Helper calculations for Store Performance Trend (Line Chart)
  const chartWidth = 500;
  const chartHeight = 200;
  const padding = 30;
  
  const salesValues = stats.daily_sales_chart.map(d => d.sales);
  const purchaseValues = stats.daily_purchases_chart?.map(d => d.sales) || [];
  const profitValues = stats.daily_profit_chart?.map(d => d.sales) || [];
  
  const allChartValues = [...salesValues, ...purchaseValues, ...profitValues];
  const maxChartValue = Math.max(...allChartValues, 500); // upper bound for graph scaling
  
  const getCoordinates = (index: number, val: number) => {
    const x = padding + (index * (chartWidth - padding * 2)) / (stats.daily_sales_chart.length - 1);
    const y = chartHeight - padding - (val * (chartHeight - padding * 2)) / maxChartValue;
    return `${x},${y}`;
  };

  const linePoints = stats.daily_sales_chart.map((d, i) => getCoordinates(i, d.sales)).join(' ');
  const purchasePoints = (stats.daily_purchases_chart || []).map((d, i) => getCoordinates(i, d.sales)).join(' ');
  const profitPoints = (stats.daily_profit_chart || []).map((d, i) => getCoordinates(i, d.sales)).join(' ');

  // SVG Doughnut Chart calculations for Category Sales Share
  const totalCategorySales = stats.category_sales_chart.reduce((sum, c) => sum + c.sales, 0);
  let accumulatedAngle = 0;
  const colors = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#6366f1', '#14b8a6'];

  const categoryPieData = stats.category_sales_chart.map((cat, idx) => {
    const percentage = totalCategorySales > 0 ? (cat.sales / totalCategorySales) * 100 : 0;
    const angle = totalCategorySales > 0 ? (cat.sales / totalCategorySales) * 360 : 0;
    const startAngle = accumulatedAngle;
    accumulatedAngle += angle;

    // SVG arc calculations
    const radius = 50;
    const cx = 80;
    const cy = 80;

    const x1 = cx + radius * Math.cos((startAngle - 90) * Math.PI / 180);
    const y1 = cy + radius * Math.sin((startAngle - 90) * Math.PI / 180);
    const x2 = cx + radius * Math.cos((startAngle + angle - 90) * Math.PI / 180);
    const y2 = cy + radius * Math.sin((startAngle + angle - 90) * Math.PI / 180);
    const largeArcFlag = angle > 180 ? 1 : 0;

    const pathData = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;

    return {
      name: cat.category_name,
      percentage,
      path: pathData,
      color: colors[idx % colors.length]
    };
  });

  return (
    <div className="space-y-8 pb-16">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white border border-gray-100 p-6 rounded-3xl shadow-sm gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight">
            Grocery Store Management Dashboard
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Real-time sales profit margins, stock valuation, supplier payments, and low stock warnings
          </p>
        </div>
        
        {/* Quick Shortcut Buttons */}
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => navigate('/admin/purchases/new')}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Record Purchase PO
          </button>
          <button
            onClick={() => navigate('/admin/suppliers')}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
          >
            <Briefcase className="w-3.5 h-3.5" /> Suppliers Directory
          </button>
        </div>
      </div>

      {/* Smart AI Insights Section */}
      {insights && (
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 shadow-xl border border-indigo-900/40 text-white space-y-4">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 border-b border-indigo-800/40 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-500/30">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-black tracking-wide text-white">Smart Store AI Insights</h2>
                  <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                    Live Analytical Telemetry
                  </span>
                </div>
                <p className="text-xs text-indigo-200/70 mt-0.5">Automated actionable intelligence synthesized from real store transactions</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate('/admin/ai-assistant')}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <Bot className="w-3.5 h-3.5" /> Ask AI Assistant
              </button>
            </div>
          </div>

          {/* AI Insights Micro-Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            
            {/* Top Selling */}
            <div 
              onClick={() => navigate('/admin/reports')}
              className="bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 p-3.5 rounded-2xl transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between text-amber-400 font-bold mb-1">
                <span className="flex items-center gap-1">🔥 Top Selling Product</span>
                <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              {insights.top_selling_product ? (
                <div>
                  <p className="font-extrabold text-sm text-white truncate">{insights.top_selling_product.name}</p>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {insights.top_selling_product.units_sold_30d} units (₹{insights.top_selling_product.revenue.toFixed(2)})
                  </p>
                </div>
              ) : (
                <p className="text-slate-400 text-[11px]">No sales recorded yet</p>
              )}
            </div>

            {/* Restock Required */}
            <div 
              onClick={() => navigate('/admin/smart-restock')}
              className="bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 p-3.5 rounded-2xl transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between text-rose-400 font-bold mb-1">
                <span className="flex items-center gap-1">⚠️ Restock Required</span>
                <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              {insights.restock_required.length > 0 ? (
                <div>
                  <p className="font-extrabold text-sm text-white">
                    {insights.restock_required.length} critical items
                  </p>
                  <p className="text-[11px] text-rose-300 mt-0.5 truncate">
                    Needs reorder: {insights.restock_required[0].name}
                  </p>
                </div>
              ) : (
                <p className="text-emerald-400 font-bold text-[11px]">🟢 All stock levels healthy</p>
              )}
            </div>

            {/* Slow Moving */}
            <div 
              onClick={() => navigate('/admin/slow-moving')}
              className="bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 p-3.5 rounded-2xl transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between text-amber-300 font-bold mb-1">
                <span className="flex items-center gap-1">🐌 Slow-Moving Product</span>
                <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              {insights.slow_moving_product ? (
                <div>
                  <p className="font-extrabold text-sm text-white truncate">{insights.slow_moving_product.name}</p>
                  <p className="text-[11px] text-amber-200/80 mt-0.5">
                    Locked capital: ₹{insights.slow_moving_product.locked_value.toFixed(2)}
                  </p>
                </div>
              ) : (
                <p className="text-slate-400 text-[11px]">Fast inventory velocity</p>
              )}
            </div>

            {/* Expiry Alert */}
            <div 
              onClick={() => navigate('/admin/expiry')}
              className="bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 p-3.5 rounded-2xl transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between text-indigo-300 font-bold mb-1">
                <span className="flex items-center gap-1">⏰ Expiring Soon</span>
                <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              {insights.expiring_soon_count > 0 ? (
                <div>
                  <p className="font-extrabold text-sm text-white">
                    {insights.expiring_soon_count} products
                  </p>
                  <p className="text-[11px] text-indigo-200 mt-0.5">
                    Within next 30 days
                  </p>
                </div>
              ) : (
                <p className="text-emerald-400 font-bold text-[11px]">No products near expiry</p>
              )}
            </div>

          </div>

          {/* AI Natural Text Summary */}
          <div className="p-3 bg-indigo-950/80 rounded-xl border border-indigo-800/60 text-xs text-indigo-100 flex items-start gap-2">
            <Zap className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              <strong>AI Executive Summary:</strong> {insights.ai_insight_summary}
            </span>
          </div>
        </div>
      )}

      {/* Metrics Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        
        {/* Today's Sales */}
        <StatsCard
          label="Today's Sales"
          value={`₹${stats.today_sales.toFixed(2)}`}
          icon={Activity}
          colorClass="text-emerald-600"
          bgColorClass="bg-emerald-50"
        />

        {/* Today's Purchases */}
        <StatsCard
          label="Today's Purchases"
          value={`₹${(stats.today_purchases || 0).toFixed(2)}`}
          icon={ShoppingBag}
          colorClass="text-blue-600"
          bgColorClass="bg-blue-50"
        />

        {/* Today's Profit */}
        <StatsCard
          label="Today's Profit"
          value={`₹${(stats.today_profit || 0).toFixed(2)}`}
          icon={Percent}
          colorClass="text-amber-600"
          bgColorClass="bg-amber-50"
        />

        {/* Current Inventory Valuation */}
        <StatsCard
          label="Stock Valuation"
          value={`₹${(stats.current_inventory_value || 0).toFixed(2)}`}
          icon={Coins}
          colorClass="text-indigo-600"
          bgColorClass="bg-indigo-50"
        />

        {/* Total Sales */}
        <StatsCard
          label="Total Sales"
          value={`₹${stats.total_sales.toFixed(2)}`}
          icon={IndianRupee}
          colorClass="text-slate-700"
          bgColorClass="bg-slate-50"
        />

        {/* Monthly Sales */}
        <StatsCard
          label="Monthly Sales"
          value={`₹${stats.monthly_sales.toFixed(2)}`}
          icon={Calendar}
          colorClass="text-purple-600"
          bgColorClass="bg-purple-50"
        />

        {/* Pending Supplier Payments */}
        <StatsCard
          label="Supplier Dues"
          value={`₹${(stats.pending_supplier_payments || 0).toFixed(2)}`}
          icon={IndianRupee}
          colorClass={stats.pending_supplier_payments > 0 ? 'text-rose-600 font-extrabold animate-pulse' : 'text-slate-655'}
          bgColorClass={stats.pending_supplier_payments > 0 ? 'bg-rose-50 border border-rose-100' : 'bg-slate-50'}
        />

        {/* Pending Customer Orders */}
        <StatsCard
          label="Pending Orders"
          value={stats.pending_orders}
          icon={Inbox}
          colorClass={stats.pending_orders > 0 ? 'text-amber-600' : 'text-slate-600'}
          bgColorClass={stats.pending_orders > 0 ? 'bg-amber-50' : 'bg-slate-50'}
        />

        {/* Out of Stock */}
        <StatsCard
          label="Out of Stock Items"
          value={stats.out_of_stock_count}
          icon={AlertCircle}
          colorClass={stats.out_of_stock_count > 0 ? 'text-rose-650' : 'text-slate-650'}
          bgColorClass={stats.out_of_stock_count > 0 ? 'bg-rose-50' : 'bg-slate-50'}
        />

        {/* Low Stock count */}
        <StatsCard
          label="Low Stock Items"
          value={stats.low_stock_count}
          icon={AlertTriangle}
          colorClass={stats.low_stock_count > 0 ? 'text-amber-600' : 'text-slate-650'}
          bgColorClass={stats.low_stock_count > 0 ? 'bg-amber-50 shadow-sm' : 'bg-slate-50'}
        />

        {/* Total Customers */}
        <StatsCard
          label="Total Customers"
          value={stats.total_customers}
          icon={Users}
          colorClass="text-sky-600"
          bgColorClass="bg-sky-50"
        />

        {/* Total Suppliers */}
        <StatsCard
          label="Total Suppliers"
          value={stats.total_suppliers || 0}
          icon={Briefcase}
          colorClass="text-teal-600"
          bgColorClass="bg-teal-50"
        />

      </div>

      {/* SVG Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Line Chart: Sales, Purchases & Profit Trends */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
              <TrendingUp className="w-4.5 h-4.5 text-emerald-600" />
              Business Performance Trend (Last 7 Days)
            </h3>
            {/* Legend */}
            <div className="flex gap-2.5 text-[9px] font-bold">
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-slate-550">Sales</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="text-slate-550">Purchases</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="text-slate-550">Profit</span>
              </div>
            </div>
          </div>

          <div className="w-full flex items-center justify-center pt-2">
            <svg 
              viewBox={`0 0 ${chartWidth} ${chartHeight}`} 
              className="w-full h-auto max-w-[500px]"
            >
              {/* Grid Lines */}
              <line x1={padding} y1={padding} x2={chartWidth - padding} y2={padding} stroke="#f1f5f9" strokeWidth={1} />
              <line x1={padding} y1={(chartHeight - padding * 2) / 2 + padding} x2={chartWidth - padding} y2={(chartHeight - padding * 2) / 2 + padding} stroke="#f1f5f9" strokeWidth={1} />
              <line x1={padding} y1={chartHeight - padding} x2={chartWidth - padding} y2={chartHeight - padding} stroke="#e2e8f0" strokeWidth={1.5} />

              {/* Sales line */}
              <polyline
                fill="none"
                stroke="#10b981"
                strokeWidth={3}
                points={linePoints}
                className="transition-all duration-700"
              />

              {/* Purchases line */}
              {purchasePoints && (
                <polyline
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  points={purchasePoints}
                  strokeDasharray="4 2"
                  className="transition-all duration-700"
                />
              )}

              {/* Profit line */}
              {profitPoints && (
                <polyline
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  points={profitPoints}
                  className="transition-all duration-700"
                />
              )}

              {/* Chart Coordinates Circles & Text */}
              {stats.daily_sales_chart.map((d, idx) => {
                const coords = getCoordinates(idx, d.sales).split(',');
                const cx = parseFloat(coords[0]);
                const cy = parseFloat(coords[1]);
                const curProfit = stats.daily_profit_chart?.[idx]?.sales || 0;

                return (
                  <g key={idx} className="group cursor-pointer">
                    <circle
                      cx={cx}
                      cy={cy}
                      r={4}
                      fill="#10b981"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                      className="hover:r-6 transition-all"
                    />
                    {/* Tooltip value */}
                    <text
                      x={cx}
                      y={cy - 12}
                      textAnchor="middle"
                      fill="#0f172a"
                      fontSize={7}
                      fontWeight="extrabold"
                      className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
                    >
                      S:₹{Math.round(d.sales)} | P:₹{Math.round(curProfit)}
                    </text>
                    {/* Date label */}
                    <text
                      x={cx}
                      y={chartHeight - 12}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize={8}
                      fontWeight="bold"
                    >
                      {d.date.slice(5)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Doughnut Chart: Category Sales Share */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-4">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
              <FolderTree className="w-4.5 h-4.5 text-emerald-600" />
              Category Sales Share
            </h3>

            {/* Custom Legend */}
            <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1 pt-2">
              {categoryPieData.map((cat) => (
                <div key={cat.name} className="flex items-center justify-between text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                    <span className="text-slate-655 truncate max-w-[100px]">{cat.name}</span>
                  </div>
                  <span className="text-slate-800 font-bold">{cat.percentage.toFixed(1)}%</span>
                </div>
              ))}
              {categoryPieData.length === 0 && (
                <p className="text-xs text-slate-400">No category sales recorded yet.</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-center pt-2">
            {categoryPieData.length > 0 ? (
              <svg viewBox="0 0 160 160" className="w-36 h-36">
                {categoryPieData.map((cat, idx) => (
                  <path
                    key={idx}
                    d={cat.path}
                    fill={cat.color}
                    className="hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <title>{`${cat.name}: ${cat.percentage.toFixed(1)}%`}</title>
                  </path>
                ))}
                <circle cx="80" cy="80" r="28" fill="#ffffff" />
                <text x="80" y="83" textAnchor="middle" fill="#475569" fontSize={8} fontWeight="bold">
                  Total Sales
                </text>
              </svg>
            ) : (
              <div className="w-32 h-32 rounded-full border-4 border-slate-100 flex items-center justify-center text-slate-400 text-[10px] font-bold">
                No Data
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Top Products Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Top-Selling Products */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-50 pb-3">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
              <BarChart3 className="w-4.5 h-4.5 text-emerald-600" />
              Top Selling Products
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold text-slate-500">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase border-b border-slate-50 pb-2">
                  <th className="py-2.5">Product</th>
                  <th className="py-2.5 text-center">Quantity Sold</th>
                  <th className="py-2.5 text-right">Revenue Generated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {stats.top_selling_products.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-6 text-slate-400 text-[11px]">
                      No sales data available.
                    </td>
                  </tr>
                ) : (
                  stats.top_selling_products.map((prod) => (
                    <tr key={prod.product_id} className="hover:bg-slate-55/10">
                      <td className="py-3 font-bold text-slate-800">{prod.name}</td>
                      <td className="py-3 text-center font-bold text-slate-700">{prod.quantity_sold} units</td>
                      <td className="py-3 text-right font-extrabold text-slate-800">₹{prod.revenue.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Profitable Products */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-50 pb-3">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
              <Percent className="w-4.5 h-4.5 text-amber-600" />
              Top Profitable Products
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold text-slate-500">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase border-b border-slate-50 pb-2">
                  <th className="py-2.5">Product</th>
                  <th className="py-2.5 text-center">Quantity Sold</th>
                  <th className="py-2.5 text-right">Net Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {!stats.top_profitable_products || stats.top_profitable_products.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-6 text-slate-400 text-[11px]">
                      No profit data available.
                    </td>
                  </tr>
                ) : (
                  stats.top_profitable_products.map((prod) => (
                    <tr key={prod.product_id} className="hover:bg-slate-55/10">
                      <td className="py-3 font-bold text-slate-800">{prod.name}</td>
                      <td className="py-3 text-center font-bold text-slate-700">{prod.quantity_sold} units</td>
                      <td className="py-3 text-right font-extrabold text-amber-600">₹{(prod.profit || 0).toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Sales and Purchases Tables Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Recent Orders */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-50 pb-3">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
              <ShoppingCart className="w-4.5 h-4.5 text-emerald-600" />
              Recent Customer Sales
            </h3>
            <button 
              onClick={() => navigate('/admin/orders')}
              className="text-emerald-600 hover:text-emerald-700 font-bold text-xs flex items-center gap-0.5 cursor-pointer"
            >
              Manage Orders <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold text-slate-500">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase border-b border-slate-50 pb-2">
                  <th className="py-2.5">Order ID</th>
                  <th className="py-2.5">Customer</th>
                  <th className="py-2.5 text-right">Bill Total</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {stats.recent_orders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-6 text-slate-400 text-[11px]">
                      No orders placed yet.
                    </td>
                  </tr>
                ) : (
                  stats.recent_orders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-slate-55/10">
                      <td className="py-3 font-mono font-bold text-slate-800">#ORD{ord.id}</td>
                      <td className="py-3">
                        <p className="font-bold text-slate-700">{ord.user?.name || 'Guest User'}</p>
                        <p className="text-[10px] text-slate-400 font-semibold">{ord.phone}</p>
                      </td>
                      <td className="py-3 text-right font-extrabold text-slate-800">₹{ord.final_amount.toFixed(2)}</td>
                      <td className="py-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          ord.status === 'Delivered' 
                            ? 'bg-emerald-50 text-emerald-600' 
                            : ord.status === 'Cancelled'
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-amber-50 text-amber-600'
                        }`}>
                          {ord.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Purchases */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-50 pb-3">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
              <ShoppingBag className="w-4.5 h-4.5 text-blue-600" />
              Recent Supplier Purchases
            </h3>
            <button 
              onClick={() => navigate('/admin/purchases')}
              className="text-blue-600 hover:text-blue-700 font-bold text-xs flex items-center gap-0.5 cursor-pointer"
            >
              Manage Purchases <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold text-slate-500">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase border-b border-slate-50 pb-2">
                  <th className="py-2.5">PO Number</th>
                  <th className="py-2.5">Supplier</th>
                  <th className="py-2.5 text-right">PO Total</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {!stats.recent_purchases || stats.recent_purchases.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-6 text-slate-400 text-[11px]">
                      No purchases recorded yet.
                    </td>
                  </tr>
                ) : (
                  stats.recent_purchases.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-55/10">
                      <td className="py-3 font-mono font-bold text-slate-800">{po.purchase_number}</td>
                      <td className="py-3">
                        <p className="font-bold text-slate-700">{po.supplier?.name}</p>
                        <p className="text-[10px] text-slate-400 font-semibold">{po.supplier?.company_name || 'N/A'}</p>
                      </td>
                      <td className="py-3 text-right font-extrabold text-slate-800">₹{po.total_amount.toFixed(2)}</td>
                      <td className="py-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          po.status === 'Received' 
                            ? 'bg-emerald-50 text-emerald-600' 
                            : po.status === 'Cancelled'
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-amber-50 text-amber-600'
                        }`}>
                          {po.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Warnings Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Low Stock Alerts */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-50 pb-3">
            <h3 className="font-extrabold text-amber-600 text-sm flex items-center gap-1.5">
              <AlertTriangle className="w-4.5 h-4.5" />
              Low Stock Products
            </h3>
            <button 
              onClick={() => navigate('/admin/low-stock')}
              className="text-amber-600 hover:text-amber-700 font-bold text-xs flex items-center gap-0.5 cursor-pointer"
            >
              Reorder Items <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold text-slate-500">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase border-b border-slate-50 pb-2">
                  <th className="py-2.5">Product</th>
                  <th className="py-2.5">Category</th>
                  <th className="py-2.5 text-right">Available Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {stats.low_stock_products.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-6 text-slate-400 text-[11px]">
                      ✓ All products are fully stocked!
                    </td>
                  </tr>
                ) : (
                  stats.low_stock_products.slice(0,5).map((prod) => (
                    <tr key={prod.id} className="hover:bg-slate-55/10">
                      <td className="py-3 font-bold text-slate-800">{prod.name}</td>
                      <td className="py-3 font-semibold text-slate-550">{prod.category?.name || 'Grocery'}</td>
                      <td className="py-3 text-right">
                        <span className={`inline-block px-2.5 py-0.5 rounded font-extrabold ${
                          prod.stock_quantity === 0 
                            ? 'bg-rose-50 text-rose-600 border border-rose-100 animate-pulse' 
                            : 'bg-amber-50 text-amber-600 border border-amber-100'
                        }`}>
                          {prod.stock_quantity} / {prod.minimum_stock ?? 10} {prod.unit}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Expiring / Expired Products */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-50 pb-3">
            <h3 className="font-extrabold text-rose-600 text-sm flex items-center gap-1.5">
              <Clock className="w-4.5 h-4.5" />
              Expiring & Expired Items
            </h3>
            <button 
              onClick={() => navigate('/admin/expiry')}
              className="text-rose-600 hover:text-rose-750 font-bold text-xs flex items-center gap-0.5 cursor-pointer"
            >
              Expiry Panel <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold text-slate-500">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase border-b border-slate-50 pb-2">
                  <th className="py-2.5">Product</th>
                  <th className="py-2.5">Expiry Date</th>
                  <th className="py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {stats.expiring_products.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-6 text-slate-400 text-[11px]">
                      No items expiring in the next 30 days.
                    </td>
                  </tr>
                ) : (
                  stats.expiring_products.slice(0,5).map((prod) => {
                    const todayStr = new Date().toISOString().slice(0, 10);
                    const isExpired = prod.expiry_date ? prod.expiry_date < todayStr : false;
                    return (
                      <tr key={prod.id} className="hover:bg-slate-55/10">
                        <td className="py-3 font-bold text-slate-850">{prod.name}</td>
                        <td className="py-3 font-mono font-bold text-slate-650">{prod.expiry_date}</td>
                        <td className="py-3 text-right">
                          <span className={`inline-block px-2.5 py-0.5 rounded font-bold text-[10px] ${
                            isExpired 
                              ? 'bg-rose-100 text-rose-800 border border-rose-200 animate-pulse' 
                              : 'bg-orange-50 text-orange-700 border border-orange-200'
                          }`}>
                            {isExpired ? 'Expired' : 'Expiring Soon'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

    </div>
  );
};

export default Dashboard;
