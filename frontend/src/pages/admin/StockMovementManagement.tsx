import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  History, Plus, X, BarChart, AlertTriangle
} from 'lucide-react';
import { StockMovement, Product } from '../../types';
import { stockService, productService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const StockMovementManagement: React.FC = () => {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [productFilter, setProductFilter] = useState('all');

  // Adjustment Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [productId, setProductId] = useState<number | ''>('');
  const [quantity, setQuantity] = useState('');
  const [movementType, setMovementType] = useState('Manual Adjustment');
  const [reason, setReason] = useState('');

  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      const [moveData, prodData] = await Promise.all([
        stockService.listMovements(),
        productService.list()
      ]);
      setMovements(moveData);
      setProducts(prodData);
    } catch (err) {
      console.error('Failed to load stock movements:', err);
      showToast('Failed to retrieve inventory audit logs.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || !quantity || parseInt(quantity) === 0) {
      showToast('Please select a product and enter a valid non-zero adjustment quantity.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      await stockService.adjust({
        product_id: parseInt(productId.toString()),
        quantity: parseInt(quantity),
        movement_type: movementType,
        reason: reason || undefined
      });
      showToast('Stock count adjusted successfully!', 'success');
      setModalOpen(false);
      setProductId('');
      setQuantity('');
      setReason('');
      loadData();
    } catch (err: any) {
      console.error('Failed to adjust stock:', err);
      showToast(err.response?.data?.detail || 'Failed to submit stock adjustment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Filter movements
  const filteredMovements = movements.filter(mv => {
    const matchesType = typeFilter === 'all' || mv.movement_type === typeFilter;
    const matchesProduct = productFilter === 'all' || mv.product_id.toString() === productFilter;
    return matchesType && matchesProduct;
  });

  const getMovementColorClass = (type: string, qty: number) => {
    if (type === 'Purchase' || type === 'Return') return 'text-emerald-700 bg-emerald-50';
    if (type === 'Sale' || type === 'Damage' || type === 'Expired') return 'text-rose-700 bg-rose-50';
    return qty > 0 ? 'text-teal-700 bg-teal-50' : 'text-amber-700 bg-amber-50';
  };

  if (loading) {
    return <Loading message="Loading stock movements registry..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <History className="w-6 h-6 text-emerald-600" />
            Stock Movements Registry & Audit
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Audit history logs of stock level transitions and log write-offs for damaged or expired items
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => navigate('/admin/stock/valuation')}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
          >
            <BarChart className="w-4 h-4" /> Stock Valuation
          </button>
          <button
            onClick={() => {
              setProductId('');
              setQuantity('');
              setReason('');
              setModalOpen(true);
            }}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-md"
          >
            <Plus className="w-4 h-4" /> Manual Stock Adjustment
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex-1 grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase">Filter Product</span>
            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 cursor-pointer"
            >
              <option value="all">All Products</option>
              {products.map(prod => (
                <option key={prod.id} value={prod.id}>{prod.name} ({prod.stock_quantity} {prod.unit} current)</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase">Filter Movement Type</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 cursor-pointer"
            >
              <option value="all">All Types</option>
              <option value="Purchase">Purchase (PO Received)</option>
              <option value="Sale">Sale (Checkout)</option>
              <option value="Return">Return (Restocked)</option>
              <option value="Damage">Damage</option>
              <option value="Expired">Expired</option>
              <option value="Manual Adjustment">Manual Adjustment</option>
            </select>
          </div>
        </div>
      </div>

      {/* Movements Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[850px]">
            <thead className="bg-slate-50 border-b border-gray-100">
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                <th className="px-6 py-4">Timestamp</th>
                <th className="px-6 py-4">Product Name</th>
                <th className="px-6 py-4 text-center">Movement Type</th>
                <th className="px-6 py-4 text-center">Previous Stock</th>
                <th className="px-6 py-4 text-center">Quantity Delta</th>
                <th className="px-6 py-4 text-center">New Stock</th>
                <th className="px-6 py-4">Reason / Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-400">
                    No stock movements logged matching criteria.
                  </td>
                </tr>
              ) : (
                filteredMovements.map((mv) => (
                  <tr key={mv.id} className="hover:bg-slate-55/30 transition-colors">
                    
                    {/* Timestamp */}
                    <td className="px-6 py-4 text-xs text-slate-400 font-semibold">
                      {new Date(mv.created_at).toLocaleString()}
                    </td>

                    {/* Product */}
                    <td className="px-6 py-4">
                      <span className="font-extrabold text-slate-800 text-xs">
                        {mv.product?.name || 'Grocery Product'}
                      </span>
                    </td>

                    {/* Movement Type */}
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold ${getMovementColorClass(mv.movement_type, mv.quantity)}`}>
                        {mv.movement_type}
                      </span>
                    </td>

                    {/* Previous Stock */}
                    <td className="px-6 py-4 text-center font-bold text-slate-500 text-xs">
                      {mv.previous_stock}
                    </td>

                    {/* Quantity delta */}
                    <td className={`px-6 py-4 text-center font-extrabold text-xs`}>
                      <span className={mv.quantity > 0 ? 'text-emerald-700' : 'text-rose-700'}>
                        {mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity}
                      </span>
                    </td>

                    {/* New Stock */}
                    <td className="px-6 py-4 text-center font-extrabold text-slate-700 text-xs">
                      {mv.new_stock}
                    </td>

                    {/* Reason */}
                    <td className="px-6 py-4 text-xs text-slate-400 italic font-semibold max-w-[200px] truncate" title={mv.reason || mv.reference_number || '-'}>
                      {mv.reason || mv.reference_number || '-'}
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADJUST STOCK MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100/50 overflow-hidden flex flex-col max-h-[90vh]">
            
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-extrabold text-slate-800 text-lg flex items-center gap-1.5">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                Adjust Product Stock Level
              </h3>
              <button 
                onClick={() => setModalOpen(false)}
                className="p-1.5 hover:bg-gray-100 rounded-xl text-gray-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustStock} className="p-6 space-y-4">
              
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-400 uppercase">Select Product *</label>
                <select
                  required
                  value={productId}
                  onChange={(e) => setProductId(parseInt(e.target.value) || '')}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold text-gray-700 focus:outline-none cursor-pointer"
                >
                  <option value="">-- Choose Product --</option>
                  {products.map(prod => (
                    <option key={prod.id} value={prod.id}>{prod.name} ({prod.stock_quantity} {prod.unit} in stock)</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Quantity delta input */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-400 uppercase">Adjustment Delta *</label>
                  <input
                    type="number"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 font-bold focus:outline-none"
                    placeholder="e.g. -5 or +10"
                  />
                  <span className="text-[10px] text-gray-400 block mt-0.5">Use negative numbers to deduct stock, positive to add.</span>
                </div>

                {/* Adjustment type selection */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-400 uppercase">Adjustment Type *</label>
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-bold text-gray-700 focus:outline-none cursor-pointer"
                  >
                    <option value="Manual Adjustment">Manual Adjustment</option>
                    <option value="Damage">Damage (Write-off)</option>
                    <option value="Expired">Expired (Deduction)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-400 uppercase">Reason / Justification</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none"
                  placeholder="e.g. Expired milk carton dump"
                />
              </div>

              <div className="p-6 border-t border-gray-50 bg-slate-50 flex justify-end gap-2 -mx-6 -mb-6 mt-6">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 border border-gray-200 bg-white rounded-xl text-gray-500 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs shadow-md cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Apply Stock Change'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
};
export default StockMovementManagement;
