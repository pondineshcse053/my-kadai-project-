import React, { useState, useEffect } from 'react';
import { 
  BarChart3, Printer, TrendingUp, 
  Download, Search, Package, Building2, Clock, AlertTriangle
} from 'lucide-react';
import { 
  adminService, reportService, analyticsService
} from '../../services/api';
import { 
  AdvancedDashboardStats, DetailedProfitLossResponse, 
  ProductProfitabilityRow, SupplierPurchaseReportRow, 
  SlowMovingProductItem, SmartRestockItem 
} from '../../types';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

type ReportTab = 'sales' | 'profit' | 'product_profit' | 'supplier_purchases' | 'slow_moving' | 'restock';

export const SalesReports: React.FC = () => {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState<ReportTab>('sales');
  const [loading, setLoading] = useState(true);

  // Date Filter Presets
  const [datePreset, setDatePreset] = useState<string>('30d');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Data Stores
  const [stats, setStats] = useState<AdvancedDashboardStats | null>(null);
  const [plData, setPlData] = useState<DetailedProfitLossResponse | null>(null);
  const [productProfit, setProductProfit] = useState<ProductProfitabilityRow[]>([]);
  const [supplierPurchases, setSupplierPurchases] = useState<SupplierPurchaseReportRow[]>([]);
  const [slowMoving, setSlowMoving] = useState<SlowMovingProductItem[]>([]);
  const [restockItems, setRestockItems] = useState<SmartRestockItem[]>([]);

  // Search in sub-reports
  const [searchQuery, setSearchQuery] = useState('');

  // Helper to compute date ranges
  const applyPreset = (preset: string) => {
    setDatePreset(preset);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    let startStr = todayStr;

    if (preset === 'today') {
      startStr = todayStr;
    } else if (preset === 'yesterday') {
      const y = new Date(now.getTime() - 86400000);
      startStr = y.toISOString().slice(0, 10);
    } else if (preset === '7d') {
      const d7 = new Date(now.getTime() - 7 * 86400000);
      startStr = d7.toISOString().slice(0, 10);
    } else if (preset === '30d') {
      const d30 = new Date(now.getTime() - 30 * 86400000);
      startStr = d30.toISOString().slice(0, 10);
    } else if (preset === 'this_month') {
      const mStart = new Date(now.getFullYear(), now.getMonth(), 1);
      startStr = mStart.toISOString().slice(0, 10);
    } else if (preset === 'prev_month') {
      const pmStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const pmEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(pmStart.toISOString().slice(0, 10));
      setEndDate(pmEnd.toISOString().slice(0, 10));
      return;
    }

    setStartDate(startStr);
    setEndDate(todayStr);
  };

  useEffect(() => {
    applyPreset('30d');
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [
        advStats,
        plRes,
        prodProfRes,
        supPurchRes,
        slowRes,
        restockRes
      ] = await Promise.all([
        adminService.getAdvancedStats().catch(() => null),
        reportService.getProfitLoss(startDate || undefined, endDate || undefined).catch(() => null),
        reportService.getProductProfitability({ start_date: startDate || undefined, end_date: endDate || undefined }).catch(() => []),
        reportService.getSupplierPurchases(startDate || undefined, endDate || undefined).catch(() => []),
        analyticsService.getSlowMoving(30).catch(() => ({ products: [] })),
        analyticsService.getSmartRestock().catch(() => ({ items: [] }))
      ]);

      setStats(advStats);
      setPlData(plRes);
      setProductProfit(prodProfRes);
      setSupplierPurchases(supPurchRes);
      setSlowMoving(slowRes.products || []);
      setRestockItems(restockRes.items || []);
    } catch (err: any) {
      console.error(err);
      addToast('error', 'Failed to retrieve reports data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (startDate && endDate) {
      loadAllData();
    }
  }, [startDate, endDate]);

  const handlePrint = () => {
    window.print();
  };

  // Export CSV
  const exportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    let filename = `report_${activeTab}_${startDate}_${endDate}.csv`;

    if (activeTab === 'sales') {
      csvContent += "Date,Orders Count,Sales Revenue (INR)\n";
      (stats?.daily_sales_chart || []).forEach((row) => {
        csvContent += `${row.date},${row.orders_count},${row.sales}\n`;
      });
    } else if (activeTab === 'product_profit') {
      csvContent += "Product Name,Category,Units Sold,Unit Price,Average Cost,Revenue,Cost,Gross Profit,Margin Percent\n";
      productProfit.forEach((p) => {
        csvContent += `"${p.product_name}","${p.category_name}",${p.units_sold},${p.selling_price},${p.average_cost_price},${p.revenue},${p.cost},${p.profit},${p.profit_margin_percent}\n`;
      });
    } else if (activeTab === 'supplier_purchases') {
      csvContent += "Supplier Name,Company,Total POs,Purchase Amount,Paid Amount,Pending Amount,Last Purchase Date\n";
      supplierPurchases.forEach((s) => {
        csvContent += `"${s.supplier_name}","${s.company_name || ''}",${s.total_purchases},${s.purchase_amount},${s.paid_amount},${s.pending_amount},"${s.last_purchase_date || ''}"\n`;
      });
    } else if (activeTab === 'slow_moving') {
      csvContent += "Product Name,Category,Current Stock,Stock Value,Units Sold,Status,Recommended Action\n";
      slowMoving.forEach((s) => {
        csvContent += `"${s.product_name}","${s.category_name}",${s.current_stock},${s.stock_value},${s.units_sold_in_period},"${s.status}","${s.recommended_action}"\n`;
      });
    } else if (activeTab === 'restock') {
      csvContent += "Product Name,Category,Current Stock,Min Stock,Avg Daily Sales,Days of Stock,Recommendation,Suggested Order Qty,Est Cost\n";
      restockItems.forEach((r) => {
        csvContent += `"${r.product_name}","${r.category_name}",${r.current_stock},${r.minimum_stock},${r.average_daily_sales},${r.estimated_days_of_stock},"${r.recommendation_level}",${r.recommended_order_quantity},${r.estimated_order_cost}\n`;
      });
    } else {
      csvContent += "Metric,Value\n";
      if (plData) {
        csvContent += `Total Sales Revenue,${plData.sales_revenue}\n`;
        csvContent += `POS Sales,${plData.pos_sales}\n`;
        csvContent += `Online Sales,${plData.online_sales}\n`;
        csvContent += `Cost of Goods Sold,${plData.product_cost}\n`;
        csvContent += `Gross Profit,${plData.gross_profit}\n`;
        csvContent += `Profit Margin Percent,${plData.profit_margin_percent}%\n`;
      }
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addToast('success', 'Report exported to CSV successfully!');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 print:p-0">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white border border-slate-200 p-6 rounded-3xl shadow-sm gap-4 print:hidden">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-emerald-600" />
            Advanced Store Reports Hub
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Multi-dimensional financial statements, product velocity profitability, supplier procurement, and inventory audits
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3.5 py-2.5 rounded-xl text-xs transition-colors cursor-pointer border border-slate-200"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2.5 rounded-xl text-xs shadow-md transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Print Statement
          </button>
        </div>
      </div>

      {/* PRINT ONLY HEADER */}
      <div className="hidden print:block text-center border-b border-gray-200 pb-4 mb-4 font-mono text-xs">
        <h1 className="text-xl font-bold">Nellai Sri Sakthi Store - Official Business Report</h1>
        <p className="text-gray-600 mt-1">Date Range: {startDate} to {endDate} | Generated: {new Date().toLocaleString()}</p>
      </div>

      {/* Date Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row items-center justify-between gap-4 print:hidden">
        
        {/* Preset Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto">
          {[
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: '7d', label: 'Last 7 Days' },
            { id: '30d', label: 'Last 30 Days' },
            { id: 'this_month', label: 'This Month' },
            { id: 'prev_month', label: 'Previous Month' },
          ].map((preset) => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                datePreset === preset.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Custom Date Pickers */}
        <div className="flex items-center gap-2 w-full lg:w-auto text-xs">
          <input
            type="date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setDatePreset('custom'); }}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-700"
          />
          <span className="text-slate-400 font-bold">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setDatePreset('custom'); }}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-700"
          />
        </div>
      </div>

      {/* Navigation Report Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-1 print:hidden">
        {[
          { id: 'sales', label: 'Sales & Revenue', icon: BarChart3 },
          { id: 'profit', label: 'Profit & Loss Summary', icon: TrendingUp },
          { id: 'product_profit', label: 'Product Profitability', icon: Package },
          { id: 'supplier_purchases', label: 'Supplier Purchases', icon: Building2 },
          { id: 'slow_moving', label: 'Slow-Moving Audit', icon: Clock },
          { id: 'restock', label: 'Restock Forecast', icon: AlertTriangle },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ReportTab)}
              className={`flex items-center gap-2 px-4 py-3 border-b-2 font-bold text-xs whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'border-emerald-600 text-emerald-600 bg-emerald-50/30'
                  : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <Loading message="Compiling analytical statements..." />
      ) : (
        <div className="space-y-6">
          
          {/* TAB 1: SALES & REVENUE */}
          {activeTab === 'sales' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Gross Sales Revenue</span>
                  <p className="text-2xl font-black text-slate-900 mt-1">₹{(plData?.sales_revenue || 0).toFixed(2)}</p>
                  <span className="text-[11px] text-slate-400">Total volume in selected period</span>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">POS Counter Channel</span>
                  <p className="text-2xl font-black text-indigo-700 mt-1">₹{(plData?.pos_sales || 0).toFixed(2)}</p>
                  <span className="text-[11px] text-slate-400">{plData?.pos_orders_count || 0} counter bills</span>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Online Orders Channel</span>
                  <p className="text-2xl font-black text-emerald-700 mt-1">₹{(plData?.online_sales || 0).toFixed(2)}</p>
                  <span className="text-[11px] text-slate-400">{plData?.online_orders_count || 0} online orders</span>
                </div>
              </div>

              {/* Daily Sales Chart Data */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6">
                <h3 className="font-bold text-slate-900 text-sm mb-4">Daily Sales Log</h3>
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Completed Orders</th>
                      <th className="py-3 px-4 text-right">Revenue (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {(stats?.daily_sales_chart || []).map((row) => (
                      <tr key={row.date} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-bold text-slate-900">{row.date}</td>
                        <td className="py-3 px-4">{row.orders_count} orders</td>
                        <td className="py-3 px-4 font-black text-slate-900 text-right">₹{row.sales.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: PROFIT & LOSS SUMMARY */}
          {activeTab === 'profit' && plData && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
              <h3 className="font-black text-base text-slate-900">Profit & Loss Reconciliation</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Gross Revenue</span>
                  <p className="text-xl font-black text-slate-900 mt-1">₹{plData.sales_revenue.toFixed(2)}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Cost of Goods (COGS)</span>
                  <p className="text-xl font-black text-blue-700 mt-1">₹{plData.product_cost.toFixed(2)}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Net Gross Profit</span>
                  <p className="text-xl font-black text-emerald-700 mt-1">₹{plData.gross_profit.toFixed(2)}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Gross Margin</span>
                  <p className="text-xl font-black text-indigo-700 mt-1">{plData.profit_margin_percent}%</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PRODUCT PROFITABILITY */}
          {activeTab === 'product_profit' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <h3 className="font-bold text-slate-900 text-sm">Product Profitability Ranking</h3>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search product..."
                    className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-3">Product Name</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Units Sold</th>
                      <th className="py-3 px-3">Selling Price</th>
                      <th className="py-3 px-3">Cost Price</th>
                      <th className="py-3 px-3">Revenue</th>
                      <th className="py-3 px-3">Gross Profit</th>
                      <th className="py-3 px-3 text-right">Margin %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {productProfit
                      .filter((p) => p.product_name.toLowerCase().includes(searchQuery.toLowerCase()))
                      .map((p) => (
                        <tr key={p.product_id} className="hover:bg-slate-50">
                          <td className="py-3 px-3 font-bold text-slate-900">{p.product_name}</td>
                          <td className="py-3 px-3 text-slate-400">{p.category_name}</td>
                          <td className="py-3 px-3 font-bold">{p.units_sold} {p.unit}</td>
                          <td className="py-3 px-3">₹{p.selling_price.toFixed(2)}</td>
                          <td className="py-3 px-3">₹{p.average_cost_price.toFixed(2)}</td>
                          <td className="py-3 px-3 font-semibold">₹{p.revenue.toFixed(2)}</td>
                          <td className="py-3 px-3 font-black text-emerald-700">₹{p.profit.toFixed(2)}</td>
                          <td className="py-3 px-3 font-bold text-right text-slate-900">{p.profit_margin_percent}%</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: SUPPLIER PURCHASES */}
          {activeTab === 'supplier_purchases' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6">
              <h3 className="font-bold text-slate-900 text-sm mb-4">Supplier Procurement & Payment Ledger</h3>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Supplier Name</th>
                    <th className="py-3 px-4">POs</th>
                    <th className="py-3 px-4">Total Purchases</th>
                    <th className="py-3 px-4">Paid Amount</th>
                    <th className="py-3 px-4">Pending Payables</th>
                    <th className="py-3 px-4 text-right">Last Purchase</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {supplierPurchases.map((s) => (
                    <tr key={s.supplier_name} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold text-slate-900">{s.supplier_name}</td>
                      <td className="py-3 px-4">{s.total_purchases}</td>
                      <td className="py-3 px-4 font-semibold">₹{s.purchase_amount.toFixed(2)}</td>
                      <td className="py-3 px-4 text-emerald-700 font-semibold">₹{s.paid_amount.toFixed(2)}</td>
                      <td className="py-3 px-4 text-rose-600 font-bold">₹{s.pending_amount.toFixed(2)}</td>
                      <td className="py-3 px-4 text-right text-slate-400">{s.last_purchase_date || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 5: SLOW MOVING AUDIT */}
          {activeTab === 'slow_moving' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6">
              <h3 className="font-bold text-slate-900 text-sm mb-4">Low-Velocity Stagnant Inventory</h3>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Product Name</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Current Stock</th>
                    <th className="py-3 px-4">Locked Value</th>
                    <th className="py-3 px-4">Sold in 30D</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Recommended Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {slowMoving.map((s) => (
                    <tr key={s.product_id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold text-slate-900">{s.product_name}</td>
                      <td className="py-3 px-4 text-slate-400">{s.category_name}</td>
                      <td className="py-3 px-4 font-bold">{s.current_stock} {s.unit}</td>
                      <td className="py-3 px-4 font-black text-slate-900">₹{s.stock_value.toFixed(2)}</td>
                      <td className="py-3 px-4">{s.units_sold_in_period}</td>
                      <td className="py-3 px-4 font-bold">{s.status}</td>
                      <td className="py-3 px-4 text-right text-indigo-700 font-semibold">{s.recommended_action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 6: RESTOCK FORECAST */}
          {activeTab === 'restock' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6">
              <h3 className="font-bold text-slate-900 text-sm mb-4">Replenishment & Safety Buffer Status</h3>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Product Name</th>
                    <th className="py-3 px-4">Current Stock</th>
                    <th className="py-3 px-4">Avg Daily Sales</th>
                    <th className="py-3 px-4">Days Remaining</th>
                    <th className="py-3 px-4">Urgency</th>
                    <th className="py-3 px-4 text-right">Suggested Order Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {restockItems.map((r) => (
                    <tr key={r.product_id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold text-slate-900">{r.product_name}</td>
                      <td className="py-3 px-4">{r.current_stock} {r.unit}</td>
                      <td className="py-3 px-4">{r.average_daily_sales} {r.unit}/d</td>
                      <td className="py-3 px-4 font-semibold">{r.estimated_days_of_stock} days</td>
                      <td className="py-3 px-4 font-bold">{r.recommendation_label}</td>
                      <td className="py-3 px-4 text-right font-black text-rose-700">
                        {r.recommended_order_quantity > 0 ? `+${r.recommended_order_quantity} ${r.unit}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </div>
      )}
    </div>
  );
};

export default SalesReports;
