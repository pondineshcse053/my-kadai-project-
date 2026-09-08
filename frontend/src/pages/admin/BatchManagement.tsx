import React, { useState, useEffect } from 'react';
import { 
  Boxes, AlertTriangle, Clock, 
  XCircle, Search, Plus, RefreshCw, X, Play, 
  Layers, Tag, ShieldAlert
} from 'lucide-react';
import { batchService, productService, branchService } from '../../services/api';
import { InventoryBatch, BatchExpiryAlertsResponse, Product, Branch } from '../../types';

export const BatchManagement: React.FC = () => {
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [alerts, setAlerts] = useState<BatchExpiryAlertsResponse | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedBranchId, setSelectedBranchId] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // FEFO Simulator State
  const [simProductId, setSimProductId] = useState<number | ''>('');
  const [simQuantity, setSimQuantity] = useState<number>(10);
  const [simResult, setSimResult] = useState<any>(null);
  const [simulating, setSimulating] = useState(false);

  // Create Batch Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    batch_number: '',
    product_id: 1,
    branch_id: 1,
    manufacturing_date: new Date().toISOString().split('T')[0],
    expiry_date: '',
    quantity: 50,
    cost_price: 0
  });
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const [batchesData, alertsData, productsData, branchesData] = await Promise.all([
        batchService.list(),
        batchService.getExpiryAlerts(),
        productService.getAll(),
        branchService.list('active')
      ]);
      setBatches(batchesData);
      setAlerts(alertsData);
      setProducts(productsData);
      setBranches(branchesData);

      if (productsData.length > 0) {
        setSimProductId(productsData[0].id);
        setFormData(prev => ({ ...prev, product_id: productsData[0].id }));
      }
    } catch (err) {
      console.error('Failed to load batch data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchBatches = async () => {
    try {
      setLoading(true);
      const bId = selectedBranchId === 'ALL' ? undefined : Number(selectedBranchId);
      const st = selectedStatus === 'ALL' ? undefined : selectedStatus;
      const [batchesData, alertsData] = await Promise.all([
        batchService.list(undefined, bId, st),
        batchService.getExpiryAlerts(bId)
      ]);
      setBatches(batchesData);
      setAlerts(alertsData);
    } catch (err) {
      console.error('Failed to fetch batches:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBatches();
  }, [selectedBranchId, selectedStatus]);

  const handleSimulateFEFO = async () => {
    if (!simProductId || simQuantity <= 0) return;
    setSimulating(true);
    try {
      const bId = selectedBranchId === 'ALL' ? undefined : Number(selectedBranchId);
      const res = await batchService.previewFEFO(Number(simProductId), simQuantity, bId);
      setSimResult(res);
    } catch (err) {
      console.error('FEFO preview error:', err);
    } finally {
      setSimulating(false);
    }
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.expiry_date) {
      setModalError('Please specify an expiry date.');
      return;
    }
    setSaving(true);
    setModalError('');
    try {
      await batchService.create(formData);
      setShowCreateModal(false);
      await fetchBatches();
    } catch (err: any) {
      setModalError(err.response?.data?.detail || 'Failed to create batch.');
    } finally {
      setSaving(false);
    }
  };

  const getStatusBadge = (expiryStatus: string) => {
    switch (expiryStatus) {
      case 'EXPIRED':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">EXPIRED</span>;
      case 'EXPIRING SOON':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">EXPIRING SOON</span>;
      case 'VALID':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">VALID</span>;
      default:
        return null;
    }
  };

  const filteredBatches = batches.filter(b => 
    b.batch_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    b.product_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 bg-slate-900 min-h-screen text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
              <Boxes className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Batch & FEFO Inventory Management</h1>
              <p className="text-sm text-slate-400">First-Expire-First-Out batch tracking, expiry monitoring, and liquidation alerts</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchBatches}
            className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition"
            title="Refresh"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-medium rounded-xl shadow-lg shadow-amber-600/20 transition"
          >
            <Plus className="w-5 h-5" />
            Add Batch
          </button>
        </div>
      </div>

      {/* Expiry Alert Summary Cards */}
      {alerts && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="p-4 bg-slate-800/60 border border-rose-500/30 rounded-2xl">
            <div className="flex items-center justify-between text-xs text-rose-400 mb-1">
              <span className="font-semibold">Expired Batches</span>
              <XCircle className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl font-bold text-rose-400">{alerts.total_expired_count}</div>
            <div className="text-[11px] text-rose-400/70 mt-1">Block from sale immediately</div>
          </div>

          <div className="p-4 bg-slate-800/60 border border-amber-500/30 rounded-2xl">
            <div className="flex items-center justify-between text-xs text-amber-400 mb-1">
              <span className="font-semibold">Expiring in ≤ 30 Days</span>
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold text-amber-400">{alerts.total_expiring_soon_count}</div>
            <div className="text-[11px] text-amber-400/70 mt-1">Eligible for clearance discount</div>
          </div>

          <div className="p-4 bg-slate-800/60 border border-indigo-500/30 rounded-2xl">
            <div className="flex items-center justify-between text-xs text-indigo-400 mb-1">
              <span className="font-semibold">Expiring in ≤ 60 Days</span>
              <Clock className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-2xl font-bold text-indigo-400">{alerts.expiring_60d_batches?.length || 0}</div>
            <div className="text-[11px] text-indigo-400/70 mt-1">Monitor sales velocity</div>
          </div>

          <div className="p-4 bg-slate-800/60 border border-emerald-500/30 rounded-2xl">
            <div className="flex items-center justify-between text-xs text-emerald-400 mb-1">
              <span className="font-semibold">At-Risk Capital</span>
              <ShieldAlert className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-emerald-400">₹{alerts.total_at_risk_value.toLocaleString()}</div>
            <div className="text-[11px] text-emerald-400/70 mt-1">Expiring stock inventory cost</div>
          </div>
        </div>
      )}

      {/* FEFO Simulator Interactive Section */}
      <div className="mb-8 p-5 bg-gradient-to-r from-slate-800/90 via-slate-800/60 to-slate-800/90 border border-slate-700/80 rounded-2xl shadow-xl">
        <div className="flex items-center gap-2 mb-3">
          <Layers className="w-5 h-5 text-amber-400" />
          <h3 className="font-bold text-sm text-white">FEFO (First-Expire-First-Out) Deduction Simulator</h3>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Test entering a product quantity to simulate how the system will automatically allocate and deduct earliest-expiring batches.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4">
          <select
            value={simProductId}
            onChange={(e) => setSimProductId(Number(e.target.value))}
            className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
          >
            {products.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>
            ))}
          </select>

          <input
            type="number"
            min="1"
            placeholder="Quantity to Sell"
            value={simQuantity}
            onChange={(e) => setSimQuantity(Number(e.target.value))}
            className="w-36 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white text-center font-bold focus:outline-none focus:border-amber-500"
          />

          <button
            onClick={handleSimulateFEFO}
            disabled={simulating}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-xl shadow transition"
          >
            <Play className="w-3.5 h-3.5" />
            {simulating ? 'Calculating...' : 'Simulate FEFO Dispatch'}
          </button>
        </div>

        {/* Simulation Results Breakdown */}
        {simResult && (
          <div className="p-4 bg-slate-900/80 border border-slate-700/80 rounded-xl space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">
                Order Quantity: <span className="text-amber-400">{simResult.requested_quantity} units</span>
              </span>
              <span className={`font-semibold ${simResult.shortage > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {simResult.shortage > 0 ? `Shortage: ${simResult.shortage} units` : '100% Fulfilled via Batches'}
              </span>
            </div>

            <div className="space-y-1.5">
              {simResult.batch_allocations?.map((alloc: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-2.5 bg-slate-800/80 border border-slate-700 rounded-lg text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-[10px]">
                      {idx + 1}
                    </span>
                    <div>
                      <span className="font-mono font-bold text-white">{alloc.batch_number}</span>
                      <span className="text-slate-400 ml-2">Expires: {alloc.expiry_date}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-slate-400">{alloc.available_in_batch} in batch</span>
                    <span className="font-bold text-emerald-400">Deduct {alloc.deduct_quantity}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          {/* Branch Filter */}
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white"
          >
            <option value="ALL">All Branches</option>
            {branches.map(b => (
              <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="active">Active</option>
            <option value="depleted">Depleted</option>
            <option value="expired">Expired</option>
          </select>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search batch # or product..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Batches Table */}
      <div className="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-slate-400 border-b border-slate-700 font-medium">
              <tr>
                <th className="p-4">Batch Number</th>
                <th className="p-4">Product Name</th>
                <th className="p-4">Branch</th>
                <th className="p-4">Available Qty</th>
                <th className="p-4">Expiry Date</th>
                <th className="p-4">Days Left</th>
                <th className="p-4 text-right">FEFO Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">Loading batch records...</td>
                </tr>
              ) : filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">No batches found.</td>
                </tr>
              ) : (
                filteredBatches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-800/60 transition">
                    <td className="p-4 font-mono font-bold text-white flex items-center gap-2">
                      <Tag className="w-3.5 h-3.5 text-amber-400" />
                      {b.batch_number}
                    </td>
                    <td className="p-4 font-semibold text-slate-200">
                      {b.product_name}
                    </td>
                    <td className="p-4">
                      {b.branch_name || 'Main Branch'}
                    </td>
                    <td className="p-4 font-bold text-white">
                      {b.quantity} / {b.initial_quantity} {b.unit}
                    </td>
                    <td className="p-4 font-medium text-slate-300">
                      {b.expiry_date}
                    </td>
                    <td className="p-4">
                      <span className={`font-semibold ${b.days_to_expiry < 0 ? 'text-rose-400' : b.days_to_expiry <= 30 ? 'text-amber-400' : 'text-slate-300'}`}>
                        {b.days_to_expiry < 0 ? `${Math.abs(b.days_to_expiry)}d ago` : `${b.days_to_expiry} days`}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      {getStatusBadge(b.expiry_status)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Batch Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-150">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-lg text-white">Create Inventory Batch</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBatch} className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Product *</label>
                <select
                  value={formData.product_id}
                  onChange={(e) => setFormData({ ...formData, product_id: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Batch Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BCH-202609-001"
                  value={formData.batch_number}
                  onChange={(e) => setFormData({ ...formData, batch_number: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Branch</label>
                  <select
                    value={formData.branch_id}
                    onChange={(e) => setFormData({ ...formData, branch_id: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white"
                  >
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Mfg Date</label>
                  <input
                    type="date"
                    value={formData.manufacturing_date}
                    onChange={(e) => setFormData({ ...formData, manufacturing_date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Expiry Date *</label>
                  <input
                    type="date"
                    required
                    value={formData.expiry_date}
                    onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white"
                  />
                </div>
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
                  disabled={saving}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-amber-600/20 transition disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Create Batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default BatchManagement;
