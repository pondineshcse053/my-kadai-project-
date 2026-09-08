import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ShoppingBag, Plus, 
  CheckCircle, X, Eye, Printer
} from 'lucide-react';
import { Purchase, Supplier } from '../../types';
import { purchaseService, supplierService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const PurchaseManagement: React.FC = () => {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Invoice view state
  const [selectedPO, setSelectedPO] = useState<Purchase | null>(null);

  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      const [poData, supData] = await Promise.all([
        purchaseService.list(),
        supplierService.list()
      ]);
      setPurchases(poData);
      setSuppliers(supData);
    } catch (err) {
      console.error('Failed to load purchases:', err);
      showToast('Failed to retrieve purchase orders.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStatusChange = async (id: number, nextStatus: 'Received' | 'Cancelled') => {
    let confirmMsg = `Are you sure you want to mark this PO as ${nextStatus}?`;
    if (nextStatus === 'Received') {
      confirmMsg = `Marking as "Received" will automatically INCREASE products stock quantities, recalculate average cost prices, and lock the invoice from future edits. Proceed?`;
    }
    
    if (!window.confirm(confirmMsg)) return;

    setUpdatingId(id);
    try {
      const updated = await purchaseService.updateStatus(id, nextStatus);
      showToast(`Purchase order advanced to ${nextStatus}!`, 'success');
      setPurchases(purchases.map(p => p.id === id ? updated : p));
      if (selectedPO && selectedPO.id === id) {
        setSelectedPO(updated);
      }
    } catch (err: any) {
      console.error('Failed to advance purchase status:', err);
      showToast(err.response?.data?.detail || 'Failed to update purchase order status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  // Filter purchases
  const filteredPurchases = purchases.filter(po => {
    const matchesStatus = statusFilter === 'all' || po.status === statusFilter;
    const matchesSupplier = supplierFilter === 'all' || po.supplier_id.toString() === supplierFilter;
    return matchesStatus && matchesSupplier;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Draft': return 'text-slate-600 bg-slate-50 border-slate-100';
      case 'Ordered': return 'text-blue-700 bg-blue-50 border-blue-100';
      case 'Received': return 'text-emerald-700 bg-emerald-50 border-emerald-100';
      case 'Cancelled': return 'text-rose-700 bg-rose-50 border-rose-100';
      default: return 'text-gray-600 bg-gray-50 border-gray-100';
    }
  };

  const getPaymentBadge = (status: string) => {
    switch (status) {
      case 'Pending': return 'text-rose-700 bg-rose-50';
      case 'Partially Paid': return 'text-blue-700 bg-blue-50';
      case 'Paid': return 'text-emerald-700 bg-emerald-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return <Loading message="Loading purchase logs..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm print:hidden">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-emerald-600" />
            Purchases & Invoice Records
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Build multi-product Purchase Orders (PO), log incoming invoices, track receiving dates and settlements
          </p>
        </div>

        <button
          onClick={() => navigate('/admin/purchases/new')}
          className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer self-start sm:self-auto shadow-md"
        >
          <Plus className="w-4 h-4" /> Create Purchase Invoice
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm print:hidden">
        <div className="flex-1 grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase">Filter Supplier</span>
            <select
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 cursor-pointer"
            >
              <option value="all">All Suppliers</option>
              {suppliers.map(sup => (
                <option key={sup.id} value={sup.id}>{sup.name} ({sup.company_name || 'N/A'})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase">Filter Status</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 cursor-pointer"
            >
              <option value="all">All PO Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Ordered">Ordered</option>
              <option value="Received">Received (Restocked)</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* PO Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden print:hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[900px]">
            <thead className="bg-slate-50 border-b border-gray-100">
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                <th className="px-6 py-4">PO Number</th>
                <th className="px-6 py-4">Supplier</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4 text-right">Invoice Amount</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-center">Payment Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-400">
                    No purchase orders found.
                  </td>
                </tr>
              ) : (
                filteredPurchases.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-55/30 transition-colors">
                    
                    {/* PO code */}
                    <td className="px-6 py-4 font-mono font-extrabold text-slate-800 text-sm">
                      {po.purchase_number}
                    </td>

                    {/* Supplier */}
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-700 text-xs">
                        {po.supplier?.name}
                      </div>
                      <span className="text-[10px] text-gray-400 font-bold block mt-0.5">
                        {po.supplier?.company_name || 'N/A'}
                      </span>
                    </td>

                    {/* Date */}
                    <td className="px-6 py-4 text-xs font-semibold text-slate-500">
                      {new Date(po.purchase_date).toLocaleDateString()}
                    </td>

                    {/* Amount */}
                    <td className="px-6 py-4 text-right font-extrabold text-slate-800">
                      ₹{po.total_amount.toFixed(2)}
                    </td>

                    {/* Status badge */}
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-block px-2.5 py-1 rounded-xl border text-[10px] font-extrabold ${getStatusBadge(po.status)}`}>
                        {po.status}
                      </span>
                    </td>

                    {/* Payment status badge */}
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${getPaymentBadge(po.payment_status)}`}>
                        {po.payment_status}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2 items-center">
                        {/* Change status action controls */}
                        {(po.status === 'Draft' || po.status === 'Ordered') && (
                          <>
                            <button
                              disabled={updatingId === po.id}
                              onClick={() => handleStatusChange(po.id, 'Received')}
                              className="px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-[10px] font-bold border border-emerald-250 cursor-pointer"
                              title="Mark Received (Restock Products)"
                            >
                              Receive
                            </button>
                            <button
                              disabled={updatingId === po.id}
                              onClick={() => handleStatusChange(po.id, 'Cancelled')}
                              className="px-2.5 py-1 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg text-[10px] font-bold border border-rose-250 cursor-pointer"
                              title="Cancel PO"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => setSelectedPO(po)}
                          className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                          title="View Invoice Sheet"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DETAIL INVOICE LAYOUT MODAL */}
      {selectedPO && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 print:p-0 print:static print:bg-white print:backdrop-blur-none">
          <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl border border-gray-100/50 overflow-hidden flex flex-col max-h-[90vh] print:max-h-none print:shadow-none print:border-none print:rounded-none">
            
            {/* Header control buttons */}
            <div className="p-6 border-b border-gray-50 flex items-center justify-between print:hidden">
              <h3 className="font-extrabold text-slate-800 text-lg">Purchase Order Invoice</h3>
              <div className="flex gap-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                >
                  <Printer className="w-4.5 h-4.5" /> Print Invoice
                </button>
                <button 
                  onClick={() => setSelectedPO(null)}
                  className="p-1.5 hover:bg-gray-100 rounded-xl text-gray-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Invoice Page */}
            <div className="p-8 space-y-6 overflow-y-auto flex-1 text-sm text-slate-700 print:overflow-visible">
              
              {/* Top Meta */}
              <div className="flex justify-between items-start border-b border-slate-100 pb-6">
                <div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">MALIGAI STORE</h2>
                  <p className="text-xs text-slate-400 mt-1">Grocery Shop Management System</p>
                  <p className="text-xs text-slate-400 font-semibold">GSTIN: 33BALAJI8888D1Z8</p>
                </div>
                <div className="text-right">
                  <span className="text-xs bg-slate-100 text-slate-500 font-bold px-2 py-0.5 rounded">PURCHASE ORDER</span>
                  <h4 className="text-lg font-mono font-extrabold text-slate-850 mt-2">{selectedPO.purchase_number}</h4>
                  <p className="text-xs text-slate-400 mt-1">Date: {new Date(selectedPO.purchase_date).toLocaleDateString()}</p>
                </div>
              </div>

              {/* Addresses Grid */}
              <div className="grid grid-cols-2 gap-8 text-xs font-semibold text-slate-500">
                <div className="space-y-1">
                  <span className="text-[10px] text-gray-400 uppercase font-bold block">Bill To (Store Owner)</span>
                  <p className="font-extrabold text-slate-800">Maligai Store Admin</p>
                  <p>12, Bazaar Main Road,</p>
                  <p>Erode, Tamil Nadu - 638001</p>
                  <p>Phone: +91 9988776655</p>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-gray-400 uppercase font-bold block">Supplier Vendor Details</span>
                  <p className="font-extrabold text-slate-800">{selectedPO.supplier?.name}</p>
                  <p className="font-bold text-slate-600">{selectedPO.supplier?.company_name || 'N/A'}</p>
                  {selectedPO.supplier?.address && <p>{selectedPO.supplier.address}</p>}
                  <p>{selectedPO.supplier?.city}{selectedPO.supplier?.pincode ? `, ${selectedPO.supplier.pincode}` : ''}</p>
                  <p>GSTIN: {selectedPO.supplier?.gst_number || 'N/A'}</p>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-2">
                <span className="text-[10px] text-gray-400 uppercase font-bold block">Purchased Products Items</span>
                <table className="w-full text-left text-xs font-semibold text-slate-500">
                  <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase">
                    <tr>
                      <th className="py-2 px-3">Product Name</th>
                      <th className="py-2 text-center">Unit Cost</th>
                      <th className="py-2 text-center">Selling Price</th>
                      <th className="py-2 text-center">Qty Received</th>
                      <th className="py-2 text-center">Tax %</th>
                      <th className="py-2 text-right px-3">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedPO.items.map((item) => {
                      const itemSubTotal = (item.quantity * item.cost_price) * (1 + item.tax / 100);
                      return (
                        <tr key={item.id}>
                          <td className="py-3 px-3 font-bold text-slate-800">{item.product?.name || 'Grocery Item'}</td>
                          <td className="py-3 text-center">₹{item.cost_price.toFixed(2)}</td>
                          <td className="py-3 text-center text-emerald-650">₹{item.selling_price.toFixed(2)}</td>
                          <td className="py-3 text-center font-extrabold text-slate-700">{item.quantity} {item.product?.unit}</td>
                          <td className="py-3 text-center font-mono text-[10px] text-slate-400">{item.tax}%</td>
                          <td className="py-3 text-right px-3 font-extrabold text-slate-800">₹{itemSubTotal.toFixed(2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Calculation Summary blocks */}
              <div className="flex flex-col items-end pt-4 border-t border-slate-100 space-y-2.5">
                <div className="flex justify-between w-64 text-xs font-semibold text-slate-500">
                  <span>Gross Invoice Cost:</span>
                  <span className="text-slate-800">₹{(selectedPO.total_amount - selectedPO.tax + selectedPO.discount).toFixed(2)}</span>
                </div>
                {selectedPO.discount > 0 && (
                  <div className="flex justify-between w-64 text-xs font-semibold text-emerald-600">
                    <span>Discount Deducted:</span>
                    <span>- ₹{selectedPO.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between w-64 text-xs font-semibold text-slate-500">
                  <span>GST Taxes Included:</span>
                  <span className="text-slate-800">₹{selectedPO.tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between w-64 border-t border-slate-200 pt-2 text-sm font-black text-slate-900">
                  <span>Final PO Total:</span>
                  <span className="text-emerald-700 text-base">₹{selectedPO.total_amount.toFixed(2)}</span>
                </div>
              </div>

              {/* Invoice footer notes */}
              {selectedPO.notes && (
                <div className="pt-4 border-t border-slate-100 text-[10px] text-slate-400 italic">
                  Remarks: "{selectedPO.notes}"
                </div>
              )}

              {/* Lock status banner for Received PO */}
              {selectedPO.status === 'Received' && (
                <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3 flex items-center gap-2 text-xs text-emerald-800 print:hidden">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>This purchase invoice is marked as <strong>Received</strong>. Stock addition and cost adjustments are finalized and locked.</span>
                </div>
              )}
            </div>

            {/* Modal Footer print option */}
            <div className="p-6 border-t border-gray-50 bg-slate-50 flex justify-end gap-2 print:hidden">
              <button
                onClick={() => setSelectedPO(null)}
                className="px-4 py-2 border border-gray-200 bg-white rounded-xl text-gray-500 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
export default PurchaseManagement;
