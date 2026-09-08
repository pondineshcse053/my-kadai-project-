import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Coins, ArrowLeft, Search
} from 'lucide-react';
import { Product } from '../../types';
import { productService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const StockValuation: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [categories, setCategories] = useState<any[]>([]);

  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      const prodData = await productService.list();
      setProducts(prodData);
      
      // Extract unique categories
      const uniqueCats = Array.from(new Set(prodData.map(p => p.category?.id).filter(id => id !== undefined)));
      const catList = uniqueCats.map(id => {
        const prod = prodData.find(p => p.category?.id === id);
        return {
          id: id,
          name: prod?.category?.name || 'Grocery'
        };
      });
      setCategories(catList);
    } catch (err) {
      console.error('Failed to load products for valuation:', err);
      showToast('Failed to load inventory valuation records.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter products
  const filteredProducts = products.filter(prod => {
    const matchesSearch = prod.name.toLowerCase().includes(search.toLowerCase()) ||
      (prod.barcode && prod.barcode.includes(search));
    const matchesCategory = categoryFilter === 'all' || prod.category_id.toString() === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  // Calculate total valuation
  const overallValuation = products.reduce((sum, p) => sum + (p.stock_quantity * (p.cost_price || 0)), 0);
  const filteredValuation = filteredProducts.reduce((sum, p) => sum + (p.stock_quantity * (p.cost_price || 0)), 0);
  
  const filteredItemsCount = filteredProducts.reduce((sum, p) => sum + p.stock_quantity, 0);

  if (loading) {
    return <Loading message="Calculating inventory values..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div className="space-y-1">
          <button
            onClick={() => navigate('/admin/stock')}
            className="flex items-center gap-1 text-xs font-bold text-gray-400 hover:text-emerald-600 transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Stock Movements
          </button>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <Coins className="w-6 h-6 text-emerald-600" />
            Inventory Stock Valuation
          </h1>
          <p className="text-xs text-slate-400">
            Real-time value computations of on-shelf grocery items based on Weighted Average Unit Costs
          </p>
        </div>
      </div>

      {/* Valuation Summary Banner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Total Net Worth Card */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl">
              <Coins className="w-8 h-8" />
            </div>
            <div>
              <span className="text-xs font-bold text-gray-450 block uppercase tracking-wider">Total Inventory Net Worth</span>
              <span className="text-2xl font-black text-slate-800">₹{overallValuation.toFixed(2)}</span>
              <span className="text-[10px] text-gray-400 block font-semibold mt-0.5">Calculated across {products.length} catalog items</span>
            </div>
          </div>
        </div>

        {/* Selected Filtered Valuation */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-blue-50 text-blue-600 rounded-2xl">
              <Coins className="w-8 h-8" />
            </div>
            <div>
              <span className="text-xs font-bold text-gray-455 block uppercase tracking-wider">Filtered Items Valuation</span>
              <span className="text-2xl font-black text-blue-750">₹{filteredValuation.toFixed(2)}</span>
              <span className="text-[10px] text-gray-400 block font-semibold mt-0.5">Representing {filteredItemsCount} total physical items</span>
            </div>
          </div>
        </div>

      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by product name or barcode..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-gray-700 font-medium"
          />
        </div>

        <div className="flex gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700 cursor-pointer"
          >
            <option value="all">All Categories</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Valuation Details Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[800px]">
            <thead className="bg-slate-50 border-b border-gray-100">
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                <th className="px-6 py-4">Product Name</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4 text-center">Current Stock</th>
                <th className="px-6 py-4 text-center">Unit Cost Price</th>
                <th className="px-6 py-4 text-center">Unit Selling Price</th>
                <th className="px-6 py-4 text-right">Total Valuation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-gray-400">
                    No products matching search criteria.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((prod) => {
                  const unitCost = prod.cost_price || 0;
                  const itemValuation = prod.stock_quantity * unitCost;
                  const isOutOfStock = prod.stock_quantity === 0;

                  return (
                    <tr key={prod.id} className="hover:bg-slate-55/30 transition-colors">
                      
                      {/* Name */}
                      <td className="px-6 py-4">
                        <span className="font-extrabold text-slate-800 text-xs">
                          {prod.name}
                        </span>
                        {prod.barcode && (
                          <span className="text-[10px] text-gray-400 font-mono block mt-0.5">Barcode: {prod.barcode}</span>
                        )}
                      </td>

                      {/* Category */}
                      <td className="px-6 py-4 text-xs font-semibold text-slate-400">
                        {prod.category?.name || 'Grocery'}
                      </td>

                      {/* Stock */}
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-block font-extrabold px-2 py-0.5 rounded text-xs ${
                          isOutOfStock 
                            ? 'bg-rose-50 text-rose-600' 
                            : 'bg-slate-50 text-slate-700'
                        }`}>
                          {prod.stock_quantity} {prod.unit}
                        </span>
                      </td>

                      {/* Cost price */}
                      <td className="px-6 py-4 text-center font-semibold text-slate-500 text-xs">
                        ₹{unitCost.toFixed(2)}
                      </td>

                      {/* Selling price */}
                      <td className="px-6 py-4 text-center font-extrabold text-emerald-650 text-xs">
                        ₹{prod.price.toFixed(2)}
                      </td>

                      {/* Total valuation */}
                      <td className="px-6 py-4 text-right font-black text-slate-850 text-xs">
                        ₹{itemValuation.toFixed(2)}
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
export default StockValuation;
