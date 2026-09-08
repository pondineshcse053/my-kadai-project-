import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Percent, ArrowLeft, ChevronDown, ChevronUp
} from 'lucide-react';
import { ProductProfitabilityRow, Category } from '../../types';
import { reportService, categoryService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const ProductProfitabilityReport: React.FC = () => {
  const [reportData, setReportData] = useState<ProductProfitabilityRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<number | 'all'>('all');
  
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
  const [sortBy, setSortBy] = useState('profit_desc');

  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadData = async () => {
    setLoading(true);
    try {
      const [data, cats] = await Promise.all([
        reportService.getProductProfitability({
          search: search || undefined,
          category_id: categoryId === 'all' ? undefined : categoryId,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          sort_by: sortBy
        }),
        categoryService.list()
      ]);
      setReportData(data);
      setCategories(cats);
    } catch (err) {
      console.error('Failed to load profitability report:', err);
      showToast('Failed to load product profitability report.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [sortBy, categoryId]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  const handleSortToggle = (field: string) => {
    let nextSort = `${field}_desc`;
    if (sortBy === `${field}_desc`) {
      nextSort = `${field}_asc`;
    }
    setSortBy(nextSort);
  };

  const getSortIcon = (field: string) => {
    if (sortBy === `${field}_desc`) return <ChevronDown className="w-3.5 h-3.5 text-emerald-600 inline" />;
    if (sortBy === `${field}_asc`) return <ChevronUp className="w-3.5 h-3.5 text-emerald-600 inline" />;
    return null;
  };

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div className="space-y-1">
          <button
            onClick={() => navigate('/admin/profit-loss')}
            className="flex items-center gap-1 text-xs font-bold text-gray-400 hover:text-emerald-600 transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to P&L Dashboard
          </button>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <Percent className="w-6 h-6 text-emerald-600" />
            Product Profitability Report
          </h1>
          <p className="text-xs text-slate-400">
            Audit sales quantities, average costs, total revenues, and net profit margins per product line
          </p>
        </div>
      </div>

      {/* Advanced Filter form */}
      <form onSubmit={handleFilterSubmit} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase">Search Product</span>
            <input
              type="text"
              placeholder="Product name or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase">Category</span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value === 'all' ? 'all' : parseInt(e.target.value))}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 cursor-pointer"
            >
              <option value="all">All Categories</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase">Start Date</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase">End Date</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-50">
          <button
            type="submit"
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-sm cursor-pointer"
          >
            Apply Filters
          </button>
        </div>
      </form>

      {/* Report Table */}
      {loading ? (
        <Loading message="Filtering report records..." />
      ) : (
        <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[1000px]">
              <thead className="bg-slate-50 border-b border-gray-100">
                <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider select-none">
                  <th className="px-6 py-4">Product Name</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4 text-center cursor-pointer hover:bg-slate-100" onClick={() => handleSortToggle('units')}>
                    Units Sold {getSortIcon('units')}
                  </th>
                  <th className="px-6 py-4 text-center">Avg Cost Price</th>
                  <th className="px-6 py-4 text-center">Avg Selling Price</th>
                  <th className="px-6 py-4 text-center cursor-pointer hover:bg-slate-100" onClick={() => handleSortToggle('revenue')}>
                    Total Revenue {getSortIcon('revenue')}
                  </th>
                  <th className="px-6 py-4 text-center">Total Cost</th>
                  <th className="px-6 py-4 text-right cursor-pointer hover:bg-slate-100" onClick={() => handleSortToggle('profit')}>
                    Total Profit {getSortIcon('profit')}
                  </th>
                  <th className="px-6 py-4 text-right">Margin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-xs font-semibold">
                {reportData.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-12 text-gray-400">
                      No sales recorded for the selected filter criteria.
                    </td>
                  </tr>
                ) : (
                  reportData.map((row) => (
                    <tr key={row.product_id} className="hover:bg-slate-55/30 transition-colors">
                      
                      {/* Name */}
                      <td className="px-6 py-4 font-bold text-slate-800 text-xs">
                        {row.product_name}
                      </td>

                      {/* Category */}
                      <td className="px-6 py-4 text-slate-400">
                        {row.category_name}
                      </td>

                      {/* Units */}
                      <td className="px-6 py-4 text-center text-slate-700">
                        {row.units_sold} {row.unit}
                      </td>

                      {/* Cost */}
                      <td className="px-6 py-4 text-center text-slate-500">
                        ₹{row.average_cost_price.toFixed(2)}
                      </td>

                      {/* Selling */}
                      <td className="px-6 py-4 text-center text-emerald-650">
                        ₹{row.selling_price.toFixed(2)}
                      </td>

                      {/* Revenue */}
                      <td className="px-6 py-4 text-center text-slate-800 font-extrabold">
                        ₹{row.revenue.toFixed(2)}
                      </td>

                      {/* Cost */}
                      <td className="px-6 py-4 text-center text-slate-500">
                        ₹{row.cost.toFixed(2)}
                      </td>

                      {/* Profit */}
                      <td className="px-6 py-4 text-right text-slate-900 font-black">
                        ₹{row.profit.toFixed(2)}
                      </td>

                      {/* Margin */}
                      <td className={`px-6 py-4 text-right font-black ${
                        row.profit_margin_percent >= 15 ? 'text-emerald-700' : row.profit_margin_percent > 5 ? 'text-amber-600' : 'text-rose-600'
                      }`}>
                        {row.profit_margin_percent.toFixed(1)}%
                      </td>

                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
};
export default ProductProfitabilityReport;
