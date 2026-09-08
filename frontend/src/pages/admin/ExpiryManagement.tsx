import React, { useState, useEffect } from 'react';
import { Calendar, RefreshCw, ArrowLeft, Search, AlertOctagon, CheckCircle2, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Product } from '../../types';
import { productService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

type TabType = 'expired' | 'expiring_soon' | 'valid';

export const ExpiryManagement: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<TabType>('expired');
  
  const { showToast } = useToast();

  const loadData = async () => {
    try {
      const data = await productService.list({ all_status: true });
      // Filter out products that don't have an expiry date set
      const productsWithExpiry = data.filter((prod) => prod.expiry_date);
      setProducts(productsWithExpiry);
    } catch (err) {
      console.error(err);
      showToast('Failed to load expiry inventory details.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getDaysDifference = (dateStr: string) => {
    const targetDate = new Date(dateStr);
    const today = new Date();
    // Clear hours for accurate day difference
    targetDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    
    const diffTime = targetDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  // Filter products by tab
  const getTabProducts = () => {
    return products.filter((prod) => {
      if (!prod.expiry_date) return false;
      const diffDays = getDaysDifference(prod.expiry_date);
      
      if (activeTab === 'expired') {
        return diffDays < 0;
      } else if (activeTab === 'expiring_soon') {
        return diffDays >= 0 && diffDays <= 30;
      } else {
        return diffDays > 30;
      }
    });
  };

  const filteredProducts = getTabProducts().filter((prod) =>
    prod.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return <Loading message="Auditing inventory expiry dates..." />;
  }

  const tabCounts = {
    expired: products.filter((p) => p.expiry_date && getDaysDifference(p.expiry_date) < 0).length,
    expiring_soon: products.filter((p) => p.expiry_date && getDaysDifference(p.expiry_date) >= 0 && getDaysDifference(p.expiry_date) <= 30).length,
    valid: products.filter((p) => p.expiry_date && getDaysDifference(p.expiry_date) > 30).length,
  };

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
              <Calendar className="w-6 h-6 text-emerald-600" />
              Expiry Management
            </h1>
          </div>
          <p className="text-xs text-gray-400">
            Monitor product manufacturing dates, expiry dates, and shelf-life flags to ensure inventory freshness.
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

      {/* Tabs list */}
      <div className="flex gap-4 border-b border-gray-100 pb-px">
        {[
          { id: 'expired', label: 'Expired', count: tabCounts.expired, icon: AlertOctagon, color: 'text-rose-600', activeBg: 'border-rose-600 text-rose-650' },
          { id: 'expiring_soon', label: 'Expiring Soon (30d)', count: tabCounts.expiring_soon, icon: Clock, color: 'text-amber-500', activeBg: 'border-amber-500 text-amber-600' },
          { id: 'valid', label: 'Valid Inventory', count: tabCounts.valid, icon: CheckCircle2, color: 'text-emerald-600', activeBg: 'border-emerald-600 text-emerald-800' }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as TabType);
                setSearchTerm('');
              }}
              className={`flex items-center gap-2 pb-3.5 px-1 border-b-2 font-bold text-sm transition-all cursor-pointer ${
                isActive 
                  ? tab.activeBg 
                  : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              <Icon className={`w-4.5 h-4.5 ${tab.color}`} />
              <span>{tab.label}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shadow-inner ${
                isActive 
                  ? 'bg-slate-100 text-slate-700' 
                  : 'bg-gray-50 text-gray-400'
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Table Container Card */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden p-6 space-y-4">
        
        {/* Search */}
        <div className="relative max-w-md w-full">
          <input
            type="text"
            placeholder={`Search ${activeTab.replace('_', ' ')} products...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-xl py-2 pl-4 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
          />
          <Search className="absolute right-3 top-2.5 w-4 h-4 text-gray-400" />
        </div>

        {/* Table list */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[700px]">
            <thead>
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 pb-2">
                <th className="py-3">Product Name</th>
                <th className="py-3">MFG Date</th>
                <th className="py-3">Expiry Date</th>
                <th className="py-3">Remaining Days</th>
                <th className="py-3">Stock Quantity</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-gray-400 text-xs font-semibold">
                    No products in this category found.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((prod) => {
                  const diffDays = getDaysDifference(prod.expiry_date!);
                  
                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/50">
                      {/* Product Name */}
                      <td className="py-3.5">
                        <p className="font-bold text-gray-800">{prod.name}</p>
                        <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md font-bold uppercase mt-1 inline-block">
                          {prod.category?.name}
                        </span>
                      </td>

                      {/* Manufacturing Date */}
                      <td className="py-3.5 text-gray-500">
                        {prod.manufacturing_date || 'N/A'}
                      </td>

                      {/* Expiry Date */}
                      <td className="py-3.5 text-gray-500 font-bold">
                        {prod.expiry_date}
                      </td>

                      {/* Remaining Days */}
                      <td className="py-3.5">
                        {diffDays < 0 ? (
                          <span className="text-rose-600 font-extrabold text-xs">
                            Expired {Math.abs(diffDays)} days ago
                          </span>
                        ) : diffDays === 0 ? (
                          <span className="text-amber-600 font-extrabold text-xs">
                            Expires Today!
                          </span>
                        ) : diffDays <= 30 ? (
                          <span className="text-amber-500 font-extrabold text-xs">
                            Expires in {diffDays} days
                          </span>
                        ) : (
                          <span className="text-emerald-600 font-bold text-xs">
                            {diffDays} days left
                          </span>
                        )}
                      </td>

                      {/* Current Stock */}
                      <td className="py-3.5 font-bold text-gray-700">
                        {prod.stock_quantity} {prod.unit}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 text-right">
                        <Link
                          to="/admin/products"
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold px-3 py-1.5 rounded-xl transition-all"
                        >
                          Edit Product
                        </Link>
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

export default ExpiryManagement;
