import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Briefcase, ArrowLeft
} from 'lucide-react';
import { SupplierPurchaseReportRow } from '../../types';
import { reportService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const SupplierPurchaseReport: React.FC = () => {
  const [reportData, setReportData] = useState<SupplierPurchaseReportRow[]>([]);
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

  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await reportService.getSupplierPurchases(startDate, endDate);
      setReportData(data);
    } catch (err) {
      console.error('Failed to load supplier purchase report:', err);
      showToast('Failed to load supplier purchases report.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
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
            <Briefcase className="w-6 h-6 text-emerald-600" />
            Supplier Purchase Volume Report
          </h1>
          <p className="text-xs text-slate-400">
            Audit total purchase invoicing counts, settlement payouts, and remaining balance debts per supplier contact
          </p>
        </div>
      </div>

      {/* Date Filters */}
      <form onSubmit={handleFilterSubmit} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col sm:flex-row items-end gap-4">
        <div className="flex-1 grid grid-cols-2 gap-4 w-full">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase">Start Date</span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase">End Date</span>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 focus:outline-none"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md transition-colors cursor-pointer w-full sm:w-auto h-[34px]"
        >
          Compute
        </button>
      </form>

      {/* Report Table */}
      {loading ? (
        <Loading message="Compiling report metrics..." />
      ) : (
        <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[800px]">
              <thead className="bg-slate-50 border-b border-gray-100">
                <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                  <th className="px-6 py-4">Supplier Vendor</th>
                  <th className="px-6 py-4">Company Name</th>
                  <th className="px-6 py-4 text-center">PO Invoices Count</th>
                  <th className="px-6 py-4 text-right">PO Total Amount</th>
                  <th className="px-6 py-4 text-right">Total Settled</th>
                  <th className="px-6 py-4 text-right">Outstanding Balance</th>
                  <th className="px-6 py-4 text-center">Last Purchase</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-xs font-semibold">
                {reportData.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-gray-400">
                      No purchase orders recorded during the selected period.
                    </td>
                  </tr>
                ) : (
                  reportData.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-55/30 transition-colors">
                      
                      {/* Name */}
                      <td className="px-6 py-4 font-bold text-slate-800 text-xs">
                        {row.supplier_name}
                      </td>

                      {/* Company */}
                      <td className="px-6 py-4 text-slate-400">
                        {row.company_name || 'N/A'}
                      </td>

                      {/* PO Count */}
                      <td className="px-6 py-4 text-center text-slate-700">
                        {row.total_purchases}
                      </td>

                      {/* PO Amount */}
                      <td className="px-6 py-4 text-right text-slate-800 font-extrabold">
                        ₹{row.purchase_amount.toFixed(2)}
                      </td>

                      {/* Total Settled */}
                      <td className="px-6 py-4 text-right text-emerald-700 font-extrabold">
                        ₹{row.paid_amount.toFixed(2)}
                      </td>

                      {/* Pending balance */}
                      <td className={`px-6 py-4 text-right font-black ${
                        row.pending_amount > 0 ? 'text-rose-600' : 'text-slate-800'
                      }`}>
                        ₹{row.pending_amount.toFixed(2)}
                      </td>

                      {/* Last PO Date */}
                      <td className="px-6 py-4 text-center text-slate-400 font-mono text-[10px]">
                        {row.last_purchase_date ? new Date(row.last_purchase_date).toLocaleDateString() : '-'}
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
export default SupplierPurchaseReport;
