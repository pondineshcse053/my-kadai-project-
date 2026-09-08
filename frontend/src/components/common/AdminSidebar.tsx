import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, FolderTree, Package, ShoppingCart, 
  Users, BarChart3, Settings, LogOut, ArrowLeft, ShoppingBag,
  Tag, Boxes, TrendingUp, Scan, Clock, Bot, AlertTriangle, Briefcase,
  Building2, ArrowLeftRight, CreditCard, Sparkles, FileSpreadsheet, Layers
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminSidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/pos', label: 'POS Billing', icon: Scan },
    { to: '/admin/business-insights', label: 'AI Business Insights', icon: Sparkles },
    { to: '/admin/branches', label: 'Branch Management', icon: Building2 },
    { to: '/admin/stock-transfers', label: 'Stock Transfers', icon: ArrowLeftRight },
    { to: '/admin/batches', label: 'Batch & FEFO', icon: Layers },
    { to: '/admin/customer-credit', label: 'Customer Credit (Udhar)', icon: CreditCard },
    { to: '/admin/invoice-scanner', label: 'Invoice OCR Scanner', icon: FileSpreadsheet },
    { to: '/admin/products', label: 'Products', icon: Package },
    { to: '/admin/categories', label: 'Categories', icon: FolderTree },
    { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
    { to: '/admin/stock/valuation', label: 'Stock Valuation', icon: Boxes },
    { to: '/admin/suppliers', label: 'Suppliers', icon: Briefcase },
    { to: '/admin/purchases', label: 'Purchases', icon: ShoppingBag },
    { to: '/admin/profit-loss', label: 'Profit & Loss', icon: TrendingUp },
    { to: '/admin/smart-restock', label: 'Smart Restock', icon: AlertTriangle },
    { to: '/admin/sales-prediction', label: 'Sales Prediction', icon: TrendingUp },
    { to: '/admin/slow-moving', label: 'Slow Moving', icon: Clock },
    { to: '/admin/ai-assistant', label: 'AI Assistant', icon: Bot },
    { to: '/admin/customers', label: 'Customers', icon: Users },
    { to: '/admin/coupons', label: 'Coupons', icon: Tag },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 h-screen sticky top-0 flex flex-col z-30 shadow-xl border-r border-slate-800 flex-shrink-0">
      
      {/* Sidebar Header */}
      <div className="p-6 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="bg-emerald-600 p-2 rounded-xl text-white shadow-md shadow-emerald-600/20">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <span className="font-black text-base text-white tracking-wider block">
              Maligai Store
            </span>
            <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest block">
              Smart Admin
            </span>
          </div>
        </div>
      </div>

      {/* Nav Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto scrollbar-thin">
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={`${item.to}-${idx}`}
              to={item.to}
              end={item.end}
              className={({ isActive }) => 
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  isActive 
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20' 
                    : 'hover:bg-slate-800/80 hover:text-slate-100 text-slate-400'
                }`
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex flex-col gap-2">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold hover:bg-slate-800 text-emerald-400 border border-emerald-400/20 hover:text-emerald-300 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Storefront
        </button>

        <div className="flex items-center justify-between mt-1 pt-2 border-t border-slate-800/60 px-1">
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-slate-100 truncate">
              {user?.name || 'Admin'}
            </span>
            <span className="text-[10px] text-slate-500 truncate">
              {user?.email || 'admin@grocery.com'}
            </span>
          </div>
          <button
            onClick={handleLogout}
            title="Log Out"
            className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};

export default AdminSidebar;
