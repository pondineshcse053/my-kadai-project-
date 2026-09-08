import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Coins, ArrowLeft, Search
} from 'lucide-react';
import { SupplierPayment, Supplier } from '../../types';
import { supplierService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

type PaymentWithSupplier = SupplierPayment & { supplier?: Supplier };

export const SupplierPaymentsList: React.FC = () => {
  const [payments, setPayments] = useState<PaymentWithSupplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');

  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadPayments = async () => {
    try {
      const data = await supplierService.listPayments();
      setPayments(data);
    } catch (err) {
      console.error('Failed to load supplier payments:', err);
      showToast('Failed to retrieve supplier payments history ledger.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  // Filter payments
  const filteredPayments = payments.filter(pay => {
    const matchesSearch = (pay.supplier?.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (pay.supplier?.company_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (pay.reference_number || '').includes(search);
      
    const matchesMethod = methodFilter === 'all' || pay.payment_method === methodFilter;
    return matchesSearch && matchesMethod;
  });

  const totalPaidSum = filteredPayments.reduce((sum, pay) => sum + pay.amount, 0);

  if (loading) {
    return <Loading message="Loading payments ledger..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div className="space-y-1">
          <button
            onClick={() => navigate('/admin/suppliers')}
            className="flex items-center gap-1 text-xs font-bold text-gray-400 hover:text-emerald-600 transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Suppliers
          </button>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <Coins className="w-6 h-6 text-emerald-600" />
            Supplier Payments Registry
          </h1>
          <p className="text-xs text-slate-400">
            Log audits of all payments and settlement transactions disbursed to suppliers
          </p>
        </div>
      </div>

      {/* Valuation Summary Banner */}
      <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm flex items-center gap-4">
        <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl">
          <Coins className="w-6 h-6" />
        </div>
        <div>
          <span className="text-xs font-bold text-gray-450 block uppercase tracking-wider">Total Disbursed Settlements</span>
          <span className="text-xl font-extrabold text-emerald-700">₹{totalPaidSum.toFixed(2)}</span>
          <span className="text-[10px] text-gray-400 block font-semibold mt-0.5">Summed across {filteredPayments.length} transactions</span>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by supplier name, company, or reference number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-gray-700 font-medium"
          />
        </div>

        <div className="flex gap-2">
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700 cursor-pointer"
          >
            <option value="all">All Methods</option>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Cheque">Cheque</option>
          </select>
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[800px]">
            <thead className="bg-slate-50 border-b border-gray-100">
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                <th className="px-6 py-4">Payment Date</th>
                <th className="px-6 py-4">Supplier / Vendor</th>
                <th className="px-6 py-4 text-center">Payment Method</th>
                <th className="px-6 py-4 text-center">Reference ID</th>
                <th className="px-6 py-4 text-right">Settlement Paid</th>
                <th className="px-6 py-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 text-xs font-semibold">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-gray-400">
                    No payment transactions logged.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((pay) => (
                  <tr key={pay.id} className="hover:bg-slate-55/30 transition-colors">
                    
                    {/* Date */}
                    <td className="px-6 py-4 text-slate-400 font-semibold">
                      {new Date(pay.payment_date).toLocaleString()}
                    </td>

                    {/* Supplier */}
                    <td className="px-6 py-4">
                      <div className="font-extrabold text-slate-800 text-xs">
                        {pay.supplier?.name}
                      </div>
                      <span className="text-[10px] text-gray-450 block mt-0.5">{pay.supplier?.company_name || 'N/A'}</span>
                    </td>

                    {/* Method */}
                    <td className="px-6 py-4 text-center">
                      <span className="inline-block px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px]">
                        {pay.payment_method}
                      </span>
                    </td>

                    {/* Reference */}
                    <td className="px-6 py-4 text-center font-mono text-[10px] text-slate-400">
                      {pay.reference_number || 'N/A'}
                    </td>

                    {/* Amount */}
                    <td className="px-6 py-4 text-right font-black text-emerald-700">
                      ₹{pay.amount.toFixed(2)}
                    </td>

                    {/* Notes */}
                    <td className="px-6 py-4 text-slate-400 italic max-w-[150px] truncate" title={pay.notes || ''}>
                      {pay.notes || '-'}
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
export default SupplierPaymentsList;
