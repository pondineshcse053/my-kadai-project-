import React, { useState, useEffect } from 'react';
import { AlertTriangle, RefreshCw, Save, ArrowLeft, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Product } from '../../types';
import { productService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const LowStockAlerts: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingStocks, setEditingStocks] = useState<{ [id: number]: number }>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  
  const { showToast } = useToast();

  const loadData = async () => {
    try {
      const data = await productService.list({ all_status: true });
      // Filter only low stock or out of stock items
      const lowStockItems = data.filter(
        (prod) => prod.stock_quantity < (prod.minimum_stock ?? 10)
      );
      setProducts(lowStockItems);
      
      // Initialize edit values
      const initialStocks: { [id: number]: number } = {};
      lowStockItems.forEach((prod) => {
        initialStocks[prod.id] = prod.stock_quantity;
      });
      setEditingStocks(initialStocks);
    } catch (err) {
      console.error(err);
      showToast('Failed to load low stock inventory.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStockChange = (productId: number, val: number) => {
    setEditingStocks((prev) => ({
      ...prev,
      [productId]: val >= 0 ? val : 0,
    }));
  };

  const handleSaveStock = async (productId: number) => {
    const newQty = editingStocks[productId];
    if (newQty === undefined) return;

    setSavingId(productId);
    try {
      await productService.update(productId, { stock_quantity: newQty });
      showToast('Stock level updated successfully!', 'success');
      loadData(); // Reload table
    } catch (err) {
      console.error(err);
      showToast('Failed to update stock quantity.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const filteredProducts = products.filter((prod) =>
    prod.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return <Loading message="Analyzing inventory stock thresholds..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link to="/admin" className="p-1.5 rounded-full hover:bg-gray-50 text-gray-500 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 tracking-tight flex items-center gap-2">
              <AlertTriangle className="w-6 h-6 text-amber-500 animate-pulse" />
              Low Stock Alerts
            </h1>
          </div>
          <p className="text-xs text-gray-400">
            Automatically tracks products that have fallen below their configured safety thresholds or are completely out of stock.
          </p>
        </div>
        
        <button
          onClick={loadData}
          className="flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-xl text-xs transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Table Card */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden p-6 space-y-4">
        
        {/* Search Bar */}
        <div className="relative max-w-md w-full">
          <input
            type="text"
            placeholder="Search low stock products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-xl py-2 pl-4 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
          />
          <Search className="absolute right-3 top-2.5 w-4 h-4 text-gray-400" />
        </div>

        {/* Table layout */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[700px]">
            <thead>
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 pb-2">
                <th className="py-3">Product Info</th>
                <th className="py-3">Current Stock</th>
                <th className="py-3">Minimum Stock</th>
                <th className="py-3">Status</th>
                <th className="py-3">Quick Restock</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-gray-400 text-xs font-semibold">
                    No low stock products found! All items are adequately stocked.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((prod) => {
                  const minStock = prod.minimum_stock ?? 10;
                  const isOutOfStock = prod.stock_quantity === 0;
                  
                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/50">
                      {/* Name & Category */}
                      <td className="py-3.5">
                        <p className="font-bold text-gray-800">{prod.name}</p>
                        <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md font-bold uppercase mt-1 inline-block">
                          {prod.category?.name}
                        </span>
                      </td>

                      {/* Stock Quantity */}
                      <td className="py-3.5 font-extrabold text-gray-700">
                        {prod.stock_quantity} {prod.unit}
                      </td>

                      {/* Minimum Stock threshold */}
                      <td className="py-3.5 text-gray-500">
                        {minStock} {prod.unit}
                      </td>

                      {/* Status badge */}
                      <td className="py-3.5">
                        {isOutOfStock ? (
                          <span className="inline-block text-[10px] font-black bg-rose-100 text-rose-800 px-2.5 py-1 rounded-full uppercase tracking-wider">
                            OUT OF STOCK
                          </span>
                        ) : (
                          <span className="inline-block text-[10px] font-black bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full uppercase tracking-wider">
                            LOW STOCK
                          </span>
                        )}
                      </td>

                      {/* Quick Restock Input */}
                      <td className="py-3.5">
                        <input
                          type="number"
                          min={0}
                          value={editingStocks[prod.id] !== undefined ? editingStocks[prod.id] : prod.stock_quantity}
                          onChange={(e) => handleStockChange(prod.id, parseInt(e.target.value) || 0)}
                          className="w-20 px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </td>

                      {/* Action save */}
                      <td className="py-3.5 text-right">
                        <button
                          onClick={() => handleSaveStock(prod.id)}
                          disabled={savingId === prod.id}
                          className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-200 text-white text-xs font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-sm"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {savingId === prod.id ? 'Saving...' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      </div>

    </div>
  );
};

export default LowStockAlerts;
