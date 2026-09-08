import React, { useState, useEffect } from 'react';
import { 
  Building2, Plus, Edit2, Trash2, TrendingUp, DollarSign, 
  Package, ShoppingCart, AlertTriangle, 
  Search, X, RefreshCw 
} from 'lucide-react';
import { branchService } from '../../services/api';
import { Branch, BranchCreate, BranchMetricsResponse, BranchInventoryItem } from '../../types';

export const BranchManagement: React.FC = () => {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [branchMetrics, setBranchMetrics] = useState<BranchMetricsResponse | null>(null);
  const [branchInventory, setBranchInventory] = useState<BranchInventoryItem[]>([]);
  const [loadingMetrics, setLoadingMetrics] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'metrics' | 'inventory'>('metrics');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [formData, setFormData] = useState<BranchCreate>({
    name: '',
    code: '',
    manager_name: '',
    phone: '',
    address: '',
    city: 'Chennai',
    pincode: '',
    status: 'active'
  });
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchBranches();
  }, []);

  const fetchBranches = async () => {
    try {
      setLoading(true);
      const data = await branchService.list();
      setBranches(data);
      if (data.length > 0 && !selectedBranch) {
        selectBranch(data[0]);
      }
    } catch (err) {
      console.error('Failed to fetch branches:', err);
    } finally {
      setLoading(false);
    }
  };

  const selectBranch = async (branch: Branch) => {
    setSelectedBranch(branch);
    setLoadingMetrics(true);
    try {
      const [metrics, inventory] = await Promise.all([
        branchService.getMetrics(branch.id),
        branchService.getInventory(branch.id)
      ]);
      setBranchMetrics(metrics);
      setBranchInventory(inventory);
    } catch (err) {
      console.error('Failed to load branch details:', err);
    } finally {
      setLoadingMetrics(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingBranch(null);
    setFormData({
      name: '',
      code: '',
      manager_name: '',
      phone: '',
      address: '',
      city: 'Chennai',
      pincode: '',
      status: 'active'
    });
    setModalError('');
    setShowModal(true);
  };

  const handleOpenEditModal = (b: Branch) => {
    setEditingBranch(b);
    setFormData({
      name: b.name,
      code: b.code,
      manager_name: b.manager_name || '',
      phone: b.phone || '',
      address: b.address || '',
      city: b.city || 'Chennai',
      pincode: b.pincode || '',
      status: b.status
    });
    setModalError('');
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalError('');
    try {
      if (editingBranch) {
        await branchService.update(editingBranch.id, formData);
      } else {
        await branchService.create(formData);
      }
      setShowModal(false);
      await fetchBranches();
    } catch (err: any) {
      setModalError(err.response?.data?.detail || 'Failed to save branch. Please check inputs.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (b: Branch) => {
    if (b.code === 'MAIN') {
      alert('The Main Branch cannot be deactivated.');
      return;
    }
    if (window.confirm(`Are you sure you want to deactivate branch "${b.name}"?`)) {
      try {
        await branchService.delete(b.id);
        await fetchBranches();
      } catch (err: any) {
        alert(err.response?.data?.detail || 'Failed to deactivate branch');
      }
    }
  };

  const filteredBranches = branches.filter(b => 
    b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    b.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (b.city && b.city.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="p-6 bg-slate-900 min-h-screen text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Multi-Branch Management</h1>
              <p className="text-sm text-slate-400">Manage retail outlets, branch inventory, and store performance</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchBranches}
            className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition"
            title="Refresh"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
          <button
            onClick={handleOpenCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-xl shadow-lg shadow-emerald-600/20 transition"
          >
            <Plus className="w-5 h-5" />
            Add New Branch
          </button>
        </div>
      </div>

      {/* Main Grid: Branch List + Detail Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Branch Cards List (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search branch name, code, or city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 transition"
            />
          </div>

          {loading ? (
            <div className="p-8 text-center text-slate-400 bg-slate-800/40 rounded-2xl border border-slate-800">
              Loading branches...
            </div>
          ) : filteredBranches.length === 0 ? (
            <div className="p-8 text-center text-slate-400 bg-slate-800/40 rounded-2xl border border-slate-800">
              No branches found matching your search.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBranches.map((b) => {
                const isSelected = selectedBranch?.id === b.id;
                return (
                  <div
                    key={b.id}
                    onClick={() => selectBranch(b)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all duration-200 ${
                      isSelected
                        ? 'bg-slate-800 border-emerald-500/50 shadow-lg shadow-emerald-500/5 ring-1 ring-emerald-500/20'
                        : 'bg-slate-800/50 border-slate-700/60 hover:bg-slate-800/90 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl border ${
                          b.code === 'MAIN' 
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' 
                            : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                        }`}>
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-white">{b.name}</h3>
                            <span className="px-2 py-0.5 text-xs font-mono font-medium rounded-md bg-slate-700 text-slate-300">
                              {b.code}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {b.city || 'Chennai'} {b.manager_name && `• Mgr: ${b.manager_name}`}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          b.status === 'active' 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}>
                          {b.status === 'active' ? 'Active' : 'Inactive'}
                        </span>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleOpenEditModal(b); }}
                          className="p-1.5 hover:bg-slate-700 text-slate-400 hover:text-slate-200 rounded-lg transition"
                          title="Edit Branch"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {b.code !== 'MAIN' && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDeactivate(b); }}
                            className="p-1.5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded-lg transition"
                            title="Deactivate Branch"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-700/50 text-xs">
                      <div>
                        <span className="text-slate-400">Stock Units:</span>
                        <span className="ml-1.5 font-medium text-slate-200">{b.total_stock_units || 0}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Valuation:</span>
                        <span className="ml-1.5 font-medium text-emerald-400">₹{(b.stock_valuation || 0).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Branch Analytics & Inventory (7 cols) */}
        <div className="lg:col-span-7">
          {selectedBranch ? (
            <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-6 space-y-6">
              
              {/* Selected Branch Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-700 gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-xl font-bold text-white">{selectedBranch.name}</h2>
                    <span className="px-2 py-0.5 text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded">
                      {selectedBranch.code}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {selectedBranch.address || 'No address specified'} {selectedBranch.phone && `• Phone: ${selectedBranch.phone}`}
                  </p>
                </div>

                {/* Tabs */}
                <div className="flex bg-slate-900/80 p-1 rounded-xl border border-slate-700">
                  <button
                    onClick={() => setActiveTab('metrics')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'metrics'
                        ? 'bg-emerald-600 text-white shadow'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Branch Performance
                  </button>
                  <button
                    onClick={() => setActiveTab('inventory')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                      activeTab === 'inventory'
                        ? 'bg-emerald-600 text-white shadow'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Inventory ({branchInventory.length})
                  </button>
                </div>
              </div>

              {loadingMetrics ? (
                <div className="py-16 text-center text-slate-400">Loading branch data...</div>
              ) : activeTab === 'metrics' && branchMetrics ? (
                <div className="space-y-6">
                  {/* Metric Stat Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 bg-slate-900/50 border border-slate-700/60 rounded-xl">
                      <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                        <span>Total Revenue</span>
                        <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                      </div>
                      <div className="text-lg font-bold text-emerald-400">
                        ₹{branchMetrics.total_sales.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {branchMetrics.total_orders_count} orders processed
                      </div>
                    </div>

                    <div className="p-3.5 bg-slate-900/50 border border-slate-700/60 rounded-xl">
                      <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                        <span>Gross Profit</span>
                        <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                      </div>
                      <div className="text-lg font-bold text-cyan-400">
                        ₹{branchMetrics.total_profit.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-cyan-500/80 mt-0.5">
                        {branchMetrics.profit_margin}% profit margin
                      </div>
                    </div>

                    <div className="p-3.5 bg-slate-900/50 border border-slate-700/60 rounded-xl">
                      <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                        <span>Stock Valuation</span>
                        <Package className="w-3.5 h-3.5 text-amber-400" />
                      </div>
                      <div className="text-lg font-bold text-amber-400">
                        ₹{branchMetrics.inventory_value.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {branchMetrics.total_stock_units} units stored
                      </div>
                    </div>

                    <div className="p-3.5 bg-slate-900/50 border border-slate-700/60 rounded-xl">
                      <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                        <span>Low Stock Items</span>
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                      </div>
                      <div className="text-lg font-bold text-rose-400">
                        {branchMetrics.low_stock_count}
                      </div>
                      <div className="text-[11px] text-rose-400/80 mt-0.5">
                        Need replenishment
                      </div>
                    </div>
                  </div>

                  {/* Top Selling Products in this Branch */}
                  <div>
                    <h4 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-emerald-400" />
                      Top Selling Products in {selectedBranch.name}
                    </h4>
                    {branchMetrics.top_selling_products.length === 0 ? (
                      <div className="p-4 bg-slate-900/40 border border-slate-800 rounded-xl text-xs text-slate-400 text-center">
                        No sales recorded for this branch yet.
                      </div>
                    ) : (
                      <div className="bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-800">
                        {branchMetrics.top_selling_products.map((item, idx) => (
                          <div key={idx} className="p-3 flex items-center justify-between text-xs">
                            <div className="flex items-center gap-3">
                              <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center font-bold text-[10px]">
                                {idx + 1}
                              </span>
                              <span className="font-medium text-slate-200">{item.name}</span>
                            </div>
                            <div className="flex items-center gap-4">
                              <span className="text-slate-400">{item.units_sold} sold</span>
                              <span className="font-semibold text-emerald-400">₹{item.revenue.toLocaleString()}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>
              ) : (
                /* Inventory Table */
                <div className="space-y-3">
                  <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-slate-900 text-slate-400 border-b border-slate-700">
                        <tr>
                          <th className="p-2.5">Product Name</th>
                          <th className="p-2.5">Category</th>
                          <th className="p-2.5">Selling Price</th>
                          <th className="p-2.5">Branch Stock</th>
                          <th className="p-2.5">Min Threshold</th>
                          <th className="p-2.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 text-slate-200">
                        {branchInventory.map((item) => {
                          const isLow = item.stock_quantity <= item.minimum_stock;
                          return (
                            <tr key={item.product_id} className="hover:bg-slate-800/40">
                              <td className="p-2.5 font-medium text-white">{item.product_name}</td>
                              <td className="p-2.5 text-slate-400">{item.category_name}</td>
                              <td className="p-2.5 font-semibold text-emerald-400">₹{item.price}</td>
                              <td className="p-2.5 font-bold">{item.stock_quantity} {item.unit}</td>
                              <td className="p-2.5 text-slate-400">{item.minimum_stock} {item.unit}</td>
                              <td className="p-2.5 text-right">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                                  isLow ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-emerald-500/10 text-emerald-400'
                                }`}>
                                  {isLow ? 'LOW STOCK' : 'IN STOCK'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>
          ) : (
            <div className="h-full flex items-center justify-center p-12 bg-slate-800/30 border border-dashed border-slate-700 rounded-2xl text-slate-400">
              Select a branch to view detailed metrics and inventory.
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Branch Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-150">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-lg text-white">
                {editingBranch ? `Edit Branch: ${editingBranch.name}` : 'Register New Branch'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-400">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Branch Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. T. Nagar Branch"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Branch Code * (Unique)</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. TNAGAR01"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Branch Manager</label>
                  <input
                    type="text"
                    placeholder="Manager full name"
                    value={formData.manager_name}
                    onChange={(e) => setFormData({ ...formData, manager_name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Phone Number</label>
                  <input
                    type="text"
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Street Address</label>
                <input
                  type="text"
                  placeholder="e.g. 12 Usman Road"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">City</label>
                  <input
                    type="text"
                    placeholder="Chennai"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Pincode</label>
                  <input
                    type="text"
                    placeholder="600017"
                    value={formData.pincode}
                    onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-emerald-600/20 transition disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingBranch ? 'Update Branch' : 'Create Branch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default BranchManagement;
