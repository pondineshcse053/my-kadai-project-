import React, { useState, useEffect } from 'react';
import { 
  ArrowLeftRight, Plus, CheckCircle, Truck, PackageCheck, 
  XCircle, Clock, Search, RefreshCw, X, AlertCircle, 
  ChevronRight, FileText, ArrowRight
} from 'lucide-react';
import { stockTransferService, branchService, productService } from '../../services/api';
import { StockTransfer, Branch, Product, StockTransferCreate } from '../../types';

export const StockTransfers: React.FC = () => {
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Transfer for Details
  const [selectedTransfer, setSelectedTransfer] = useState<StockTransfer | null>(null);

  // New Transfer Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [fromBranchId, setFromBranchId] = useState<number | ''>('');
  const [toBranchId, setToBranchId] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [transferItems, setTransferItems] = useState<Array<{ product_id: number; quantity: number; available: number; unit: string }>>([]);
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const [transfersData, branchesData, productsData] = await Promise.all([
        stockTransferService.list(),
        branchService.list('active'),
        productService.getAll()
      ]);
      setTransfers(transfersData);
      setBranches(branchesData);
      setProducts(productsData);

      if (branchesData.length >= 2) {
        setFromBranchId(branchesData[0].id);
        setToBranchId(branchesData[1].id);
      }
    } catch (err) {
      console.error('Failed to load transfers data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchTransfers = async () => {
    try {
      setLoading(true);
      const filter = statusFilter === 'ALL' ? undefined : statusFilter;
      const data = await stockTransferService.list(undefined, filter);
      setTransfers(data);
    } catch (err) {
      console.error('Failed to fetch transfers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransfers();
  }, [statusFilter]);

  const handleOpenCreate = () => {
    setModalError('');
    setNotes('');
    if (branches.length >= 2) {
      setFromBranchId(branches[0].id);
      setToBranchId(branches[1].id);
    }
    setTransferItems([
      { product_id: products[0]?.id || 1, quantity: 10, available: products[0]?.stock_quantity || 0, unit: products[0]?.unit || 'units' }
    ]);
    setShowCreateModal(true);
  };

  const handleAddItemRow = () => {
    const firstProd = products[0];
    setTransferItems([
      ...transferItems,
      { product_id: firstProd?.id || 1, quantity: 5, available: firstProd?.stock_quantity || 0, unit: firstProd?.unit || 'units' }
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (transferItems.length === 1) return;
    setTransferItems(transferItems.filter((_, i) => i !== index));
  };

  const handleProductChange = (index: number, prodId: number) => {
    const prod = products.find(p => p.id === prodId);
    const updated = [...transferItems];
    updated[index] = {
      product_id: prodId,
      quantity: 5,
      available: prod?.stock_quantity || 0,
      unit: prod?.unit || 'units'
    };
    setTransferItems(updated);
  };

  const handleQuantityChange = (index: number, qty: number) => {
    const updated = [...transferItems];
    updated[index].quantity = qty;
    setTransferItems(updated);
  };

  const handleCreateTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    if (fromBranchId === toBranchId) {
      setModalError('Source and destination branches cannot be the same.');
      return;
    }

    if (transferItems.some(i => i.quantity <= 0)) {
      setModalError('All item quantities must be greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: StockTransferCreate = {
        from_branch_id: Number(fromBranchId),
        to_branch_id: Number(toBranchId),
        notes: notes || undefined,
        items: transferItems.map(i => ({
          product_id: i.product_id,
          quantity: i.quantity
        }))
      };

      await stockTransferService.create(payload);
      setShowCreateModal(false);
      await fetchTransfers();
    } catch (err: any) {
      setModalError(err.response?.data?.detail || 'Failed to create stock transfer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusTransition = async (transferId: number, nextStatus: string) => {
    if (!window.confirm(`Are you sure you want to change status to "${nextStatus}"?`)) return;

    try {
      await stockTransferService.updateStatus(transferId, nextStatus);
      await fetchTransfers();
      if (selectedTransfer && selectedTransfer.id === transferId) {
        const updated = transfers.find(t => t.id === transferId);
        if (updated) setSelectedTransfer({ ...updated, status: nextStatus as any });
      }
    } catch (err: any) {
      alert(err.response?.data?.detail || `Failed to transition to ${nextStatus}`);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Requested':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20"><Clock className="w-3 h-3" /> Requested</span>;
      case 'Approved':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20"><CheckCircle className="w-3 h-3" /> Approved</span>;
      case 'Dispatched':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-500/10 text-purple-400 border border-purple-500/20"><Truck className="w-3 h-3" /> In Transit</span>;
      case 'Received':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"><PackageCheck className="w-3 h-3" /> Completed</span>;
      case 'Cancelled':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-500/10 text-rose-400 border border-rose-500/20"><XCircle className="w-3 h-3" /> Cancelled</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-xs bg-slate-700 text-slate-300">{status}</span>;
    }
  };

  const filteredTransfers = transfers.filter(t => 
    t.transfer_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.from_branch_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.to_branch_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 bg-slate-900 min-h-screen text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
              <ArrowLeftRight className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Inter-Branch Stock Transfers</h1>
              <p className="text-sm text-slate-400">Request, approve, dispatch, and track goods movements between stores</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchTransfers}
            className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition"
            title="Refresh"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl shadow-lg shadow-indigo-600/20 transition"
          >
            <Plus className="w-5 h-5" />
            Create Transfer Request
          </button>
        </div>
      </div>

      {/* Filters & Pipeline Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {['ALL', 'Requested', 'Approved', 'Dispatched', 'Received', 'Cancelled'].map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition ${
                statusFilter === tab
                  ? 'bg-indigo-600 text-white shadow'
                  : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 border border-slate-700/60'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search transfer # or branch..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Transfer List Table */}
      <div className="bg-slate-800/50 border border-slate-700/80 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/80 text-slate-400 border-b border-slate-700 font-medium">
              <tr>
                <th className="p-4">Transfer Number</th>
                <th className="p-4">Source Branch</th>
                <th className="p-4">Destination Branch</th>
                <th className="p-4">Items Count</th>
                <th className="p-4">Status</th>
                <th className="p-4">Date</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">Loading transfer records...</td>
                </tr>
              ) : filteredTransfers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">No stock transfers found.</td>
                </tr>
              ) : (
                filteredTransfers.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-800/60 transition">
                    <td className="p-4 font-mono font-bold text-white flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-indigo-400" />
                      {t.transfer_number}
                    </td>
                    <td className="p-4">
                      <span className="font-semibold text-slate-200">{t.from_branch_name}</span>
                    </td>
                    <td className="p-4">
                      <span className="font-semibold text-slate-200">{t.to_branch_name}</span>
                    </td>
                    <td className="p-4 font-medium">
                      {t.items?.length || 0} product(s)
                    </td>
                    <td className="p-4">
                      {getStatusBadge(t.status)}
                    </td>
                    <td className="p-4 text-slate-400">
                      {new Date(t.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* State Action Buttons */}
                        {t.status === 'Requested' && (
                          <button
                            onClick={() => handleStatusTransition(t.id, 'Approved')}
                            className="px-2.5 py-1 bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white rounded-lg border border-blue-500/30 transition text-[11px] font-medium"
                          >
                            Approve
                          </button>
                        )}
                        {t.status === 'Approved' && (
                          <button
                            onClick={() => handleStatusTransition(t.id, 'Dispatched')}
                            className="px-2.5 py-1 bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white rounded-lg border border-purple-500/30 transition text-[11px] font-medium"
                          >
                            Dispatch Goods
                          </button>
                        )}
                        {t.status === 'Dispatched' && (
                          <button
                            onClick={() => handleStatusTransition(t.id, 'Received')}
                            className="px-2.5 py-1 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white rounded-lg border border-emerald-500/30 transition text-[11px] font-medium"
                          >
                            Mark Received
                          </button>
                        )}
                        {['Requested', 'Approved'].includes(t.status) && (
                          <button
                            onClick={() => handleStatusTransition(t.id, 'Cancelled')}
                            className="px-2.5 py-1 bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white rounded-lg border border-rose-500/20 transition text-[11px]"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedTransfer(t)}
                          className="p-1.5 hover:bg-slate-700 text-slate-400 hover:text-slate-200 rounded-lg transition"
                          title="View Details"
                        >
                          <ChevronRight className="w-4 h-4" />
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

      {/* New Transfer Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-150">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-lg text-white flex items-center gap-2">
                <ArrowLeftRight className="w-5 h-5 text-indigo-400" />
                Initiate Stock Transfer
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTransfer} className="p-6 space-y-5">
              {modalError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {modalError}
                </div>
              )}

              {/* Source and Destination Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-800/40 border border-slate-700/60 rounded-xl">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">From Branch (Source) *</label>
                  <select
                    value={fromBranchId}
                    onChange={(e) => setFromBranchId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">To Branch (Destination) *</label>
                  <select
                    value={toBranchId}
                    onChange={(e) => setToBranchId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                  >
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Transfer Items Line Items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-slate-300">Transfer Items</label>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Product
                  </button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {transferItems.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-3 p-2.5 bg-slate-800/80 border border-slate-700/80 rounded-xl text-xs">
                      <div className="flex-1">
                        <select
                          value={item.product_id}
                          onChange={(e) => handleProductChange(idx, Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs"
                        >
                          {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>
                          ))}
                        </select>
                      </div>
                      <div className="w-24">
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) => handleQuantityChange(idx, Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-medium text-xs text-center"
                        />
                      </div>
                      <span className="text-slate-400 w-12 text-center">{item.unit}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItemRow(idx)}
                        className="p-1 hover:bg-slate-700 text-slate-400 hover:text-rose-400 rounded transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Transfer Notes / Reason</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Stock replenishment for festival weekend sale..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-indigo-600/20 transition disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Transfer Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Details Drawer / Modal */}
      {selectedTransfer && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-white">{selectedTransfer.transfer_number}</h3>
                <p className="text-xs text-slate-400 mt-0.5">Transfer Details & Status</p>
              </div>
              <button
                onClick={() => setSelectedTransfer(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Route Banner */}
              <div className="p-4 bg-slate-800/60 border border-slate-700 rounded-xl flex items-center justify-between text-xs">
                <div className="text-center">
                  <div className="text-slate-400">Origin</div>
                  <div className="font-bold text-slate-200 mt-0.5">{selectedTransfer.from_branch_name}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-indigo-400" />
                <div className="text-center">
                  <div className="text-slate-400">Destination</div>
                  <div className="font-bold text-slate-200 mt-0.5">{selectedTransfer.to_branch_name}</div>
                </div>
                <div className="border-l border-slate-700 pl-4 text-center">
                  <div className="text-slate-400">Status</div>
                  <div className="mt-0.5">{getStatusBadge(selectedTransfer.status)}</div>
                </div>
              </div>

              {/* Items List */}
              <div>
                <h4 className="text-xs font-semibold text-slate-400 mb-2">Transferred Products</h4>
                <div className="bg-slate-800/40 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800 text-xs">
                  {selectedTransfer.items?.map((item, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between">
                      <span className="font-medium text-slate-200">{item.product_name}</span>
                      <span className="font-bold text-indigo-400">{item.quantity} {item.unit}</span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedTransfer.notes && (
                <div className="text-xs text-slate-400 bg-slate-800/40 p-3 rounded-xl border border-slate-800">
                  <span className="font-semibold text-slate-300">Notes:</span> {selectedTransfer.notes}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setSelectedTransfer(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-xl transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default StockTransfers;
