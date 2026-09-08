import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Briefcase, ArrowLeft, Phone, Mail, MapPin, 
  Coins, IndianRupee, ShoppingBag, FileText, X
} from 'lucide-react';
import { SupplierDetails as SupplierDetailsType } from '../../types';
import { supplierService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const SupplierDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [details, setDetails] = useState<SupplierDetailsType | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { showToast } = useToast();

  // Payment Modal state
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const loadDetails = async () => {
    if (!id) return;
    try {
      const data = await supplierService.get(parseInt(id));
      setDetails(data);
    } catch (err) {
      console.error('Failed to load supplier details:', err);
      showToast('Supplier record not found or inaccessible.', 'error');
      navigate('/admin/suppliers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
  }, [id]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !amount || parseFloat(amount) <= 0) {
      showToast('Please enter a valid payment amount.', 'warning');
      return;
    }

    setPaying(true);
    try {
      await supplierService.recordPayment(parseInt(id), {
        amount: parseFloat(amount),
        payment_method: paymentMethod,
        reference_number: referenceNumber || undefined,
        notes: notes || undefined
      });
      showToast('Supplier payment logged successfully!', 'success');
      setPaymentModalOpen(false);
      setAmount('');
      setReferenceNumber('');
      setNotes('');
      loadDetails();
    } catch (err: any) {
      console.error('Failed to log payment:', err);
      showToast(err.response?.data?.detail || 'Failed to record supplier payment.', 'error');
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return <Loading message="Loading supplier ledger & stats..." />;
  }

  if (!details) return null;

  const { supplier, total_purchases, total_purchase_amount, pending_supplier_payment, products_supplied, purchase_history, payment_history } = details;

  return (
    <div className="space-y-6 pb-16">
      
      {/* Back Link & Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div className="space-y-1">
          <button
            onClick={() => navigate('/admin/suppliers')}
            className="flex items-center gap-1 text-xs font-bold text-gray-400 hover:text-emerald-600 transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Suppliers
          </button>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-emerald-600" />
            {supplier.name}
          </h1>
          <p className="text-xs text-slate-400">
            {supplier.company_name ? `${supplier.company_name} | ` : ''}Supplier Ledger Details
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setPaymentModalOpen(true)}
            disabled={pending_supplier_payment <= 0}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-md"
          >
            <Coins className="w-4 h-4" /> Record Payment
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Total Purchase Amount */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm flex items-center gap-4">
          <div className="p-3.5 bg-blue-50 text-blue-650 rounded-2xl">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-gray-400 block uppercase tracking-wider">Total PO Volume</span>
            <span className="text-xl font-extrabold text-slate-800">₹{total_purchase_amount.toFixed(2)}</span>
            <span className="text-[10px] text-gray-400 block font-semibold mt-0.5">{total_purchases} purchase invoices</span>
          </div>
        </div>

        {/* Paid Amount */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm flex items-center gap-4">
          <div className="p-3.5 bg-emerald-50 text-emerald-650 rounded-2xl">
            <Coins className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-gray-400 block uppercase tracking-wider">Total Paid</span>
            <span className="text-xl font-extrabold text-emerald-700">₹{(total_purchase_amount - pending_supplier_payment).toFixed(2)}</span>
            <span className="text-[10px] text-gray-400 block font-semibold mt-0.5">{payment_history.length} payment records</span>
          </div>
        </div>

        {/* Pending Supplier Payment */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm flex items-center gap-4">
          <div className={`p-3.5 rounded-2xl ${pending_supplier_payment > 0 ? 'bg-rose-50 text-rose-650' : 'bg-slate-50 text-slate-650'}`}>
            <IndianRupee className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-gray-400 block uppercase tracking-wider">Outstanding Dues</span>
            <span className={`text-xl font-extrabold ${pending_supplier_payment > 0 ? 'text-rose-600 animate-pulse' : 'text-slate-800'}`}>
              ₹{pending_supplier_payment.toFixed(2)}
            </span>
            <span className="text-[10px] text-gray-400 block font-semibold mt-0.5">Settlement is required</span>
          </div>
        </div>

      </div>

      {/* Main Grid: Details + Supplied Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Contact Info Profile */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-6 lg:col-span-1">
          <h3 className="font-extrabold text-slate-800 text-sm border-b border-slate-50 pb-3">
            Contact & Business Info
          </h3>

          <div className="space-y-4 text-xs font-semibold text-slate-600">
            {supplier.company_name && (
              <div>
                <span className="text-[10px] text-gray-400 uppercase font-bold block">Company</span>
                <p className="text-slate-800 text-sm font-extrabold mt-0.5">{supplier.company_name}</p>
              </div>
            )}

            {supplier.gst_number && (
              <div>
                <span className="text-[10px] text-gray-400 uppercase font-bold block">GST Registration</span>
                <p className="text-slate-800 text-xs font-mono font-bold mt-0.5">{supplier.gst_number}</p>
              </div>
            )}

            <div>
              <span className="text-[10px] text-gray-400 uppercase font-bold block">Phone Number</span>
              <p className="text-slate-800 mt-0.5 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-emerald-500" />
                {supplier.phone || 'N/A'}
              </p>
              {supplier.whatsapp_number && (
                <a
                  href={`https://wa.me/${supplier.whatsapp_number}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block mt-1 text-[10px] text-emerald-600 font-bold hover:underline"
                >
                  WhatsApp: {supplier.whatsapp_number}
                </a>
              )}
            </div>

            <div>
              <span className="text-[10px] text-gray-400 uppercase font-bold block">Email Address</span>
              <p className="text-slate-850 mt-0.5 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-sky-400" />
                {supplier.email || 'N/A'}
              </p>
            </div>

            <div>
              <span className="text-[10px] text-gray-400 uppercase font-bold block">Physical Address</span>
              <p className="text-slate-700 mt-0.5 leading-relaxed flex items-start gap-1">
                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                <span>
                  {supplier.address && `${supplier.address}, `}
                  {supplier.city}
                  {supplier.pincode && ` - ${supplier.pincode}`}
                  {!supplier.address && !supplier.city && 'N/A'}
                </span>
              </p>
            </div>

            {supplier.notes && (
              <div className="pt-2 border-t border-slate-50">
                <span className="text-[10px] text-gray-400 uppercase font-bold block">Supplier Notes</span>
                <p className="text-slate-500 font-semibold italic mt-1 bg-slate-50 p-2.5 rounded-xl">
                  "{supplier.notes}"
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Supplied Products */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4 lg:col-span-2">
          <h3 className="font-extrabold text-slate-800 text-sm border-b border-slate-50 pb-3">
            Supplied Products Catalog
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold text-slate-500">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase border-b border-slate-50 pb-2">
                  <th className="py-2">Product Name</th>
                  <th className="py-2">Category</th>
                  <th className="py-2 text-center">Cost Price</th>
                  <th className="py-2 text-center">Selling Price</th>
                  <th className="py-2 text-right">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {products_supplied.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-slate-400 text-[11px]">
                      No products associated with this supplier yet. Products are associated automatically when received via purchase orders.
                    </td>
                  </tr>
                ) : (
                  products_supplied.map((prod) => (
                    <tr key={prod.id} className="hover:bg-slate-55/10">
                      <td className="py-3 font-bold text-slate-800">{prod.name}</td>
                      <td className="py-3 text-slate-400">{prod.category?.name || 'Grocery'}</td>
                      <td className="py-3 text-center font-bold text-slate-600">₹{prod.cost_price?.toFixed(2) || '0.00'}</td>
                      <td className="py-3 text-center font-extrabold text-emerald-650">₹{prod.price.toFixed(2)}</td>
                      <td className="py-3 text-right">
                        <span className={`inline-block font-extrabold text-[10px] px-1.5 py-0.5 rounded ${
                          prod.stock_quantity <= (prod.minimum_stock ?? 10) 
                            ? 'bg-rose-50 text-rose-600' 
                            : 'bg-emerald-50 text-emerald-600'
                        }`}>
                          {prod.stock_quantity} {prod.unit}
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

      {/* Tables Block: Purchases & Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Purchases History */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
          <h3 className="font-extrabold text-slate-800 text-sm border-b border-slate-50 pb-3 flex items-center gap-1.5">
            <FileText className="w-4.5 h-4.5 text-blue-600" />
            Purchase Invoices History
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold text-slate-500">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase border-b border-slate-50 pb-2">
                  <th className="py-2">PO Code</th>
                  <th className="py-2">Date</th>
                  <th className="py-2 text-right">Invoice total</th>
                  <th className="py-2 text-center">Status</th>
                  <th className="py-2 text-center">Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {purchase_history.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-6 text-slate-400 text-[11px]">
                      No purchase orders recorded yet.
                    </td>
                  </tr>
                ) : (
                  purchase_history.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-55/10">
                      <td className="py-3 font-mono font-bold text-slate-800">{po.purchase_number}</td>
                      <td className="py-3 text-slate-400">{new Date(po.purchase_date).toLocaleDateString()}</td>
                      <td className="py-3 text-right font-extrabold text-slate-850">₹{po.total_amount.toFixed(2)}</td>
                      <td className="py-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          po.status === 'Received' 
                            ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' 
                            : po.status === 'Cancelled'
                            ? 'bg-rose-50 text-rose-600 border border-rose-100'
                            : 'bg-amber-50 text-amber-600 border border-amber-100'
                        }`}>
                          {po.status}
                        </span>
                      </td>
                      <td className="py-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          po.payment_status === 'Paid' 
                            ? 'bg-emerald-50 text-emerald-600' 
                            : po.payment_status === 'Partially Paid'
                            ? 'bg-blue-50 text-blue-600'
                            : 'bg-rose-50 text-rose-600'
                        }`}>
                          {po.payment_status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payments Ledger */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
          <h3 className="font-extrabold text-slate-800 text-sm border-b border-slate-50 pb-3 flex items-center gap-1.5">
            <Coins className="w-4.5 h-4.5 text-emerald-600" />
            Supplier Payments Ledger
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold text-slate-500">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase border-b border-slate-50 pb-2">
                  <th className="py-2">Date</th>
                  <th className="py-2">Method</th>
                  <th className="py-2">Reference</th>
                  <th className="py-2 text-right">Amount Paid</th>
                  <th className="py-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {payment_history.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-6 text-slate-400 text-[11px]">
                      No payment settlements recorded yet.
                    </td>
                  </tr>
                ) : (
                  payment_history.map((pay) => (
                    <tr key={pay.id} className="hover:bg-slate-55/10">
                      <td className="py-3 text-slate-400">{new Date(pay.payment_date).toLocaleDateString()}</td>
                      <td className="py-3 text-slate-700 font-bold">{pay.payment_method}</td>
                      <td className="py-3 font-mono text-[10px] text-slate-400">{pay.reference_number || 'N/A'}</td>
                      <td className="py-3 text-right font-extrabold text-emerald-700">₹{pay.amount.toFixed(2)}</td>
                      <td className="py-3 text-slate-450 italic truncate max-w-[120px]" title={pay.notes || ''}>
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

      {/* RECORD PAYMENT MODAL */}
      {paymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100/50 overflow-hidden flex flex-col max-h-[90vh]">
            
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-extrabold text-slate-800 text-lg flex items-center gap-1.5">
                <Coins className="w-5 h-5 text-emerald-600" />
                Record Supplier Payment
              </h3>
              <button 
                onClick={() => setPaymentModalOpen(false)}
                className="p-1.5 hover:bg-gray-100 rounded-xl text-gray-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4">
              
              <div className="bg-slate-50 p-4 rounded-2xl flex justify-between items-center text-xs font-semibold text-slate-500">
                <span>Maximum Outstanding:</span>
                <span className="font-extrabold text-rose-600 text-sm">₹{pending_supplier_payment.toFixed(2)}</span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-400 uppercase">Payment Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="0.01"
                  max={pending_supplier_payment}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="e.g. 5000"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-400 uppercase">Payment Method *</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                  <option value="Bank Transfer">Bank Transfer (NEFT / IMPS)</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-400 uppercase">Reference Number</label>
                <input
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="Transaction ID or Cheque number"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-400 uppercase">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="Payment remarks..."
                />
              </div>

              <div className="p-6 border-t border-gray-50 bg-slate-50 flex justify-end gap-2 -mx-6 -mb-6 mt-6">
                <button
                  type="button"
                  onClick={() => setPaymentModalOpen(false)}
                  className="px-4 py-2.5 border border-gray-200 bg-white rounded-xl text-gray-500 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paying}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs shadow-md cursor-pointer"
                >
                  {paying ? 'Processing...' : 'Record Payment'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
};
export default SupplierDetails;
