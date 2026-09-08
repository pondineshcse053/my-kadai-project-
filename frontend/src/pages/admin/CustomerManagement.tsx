import React, { useState, useEffect } from 'react';
import { Users, Trash2, Calendar, ShieldCheck, Search, Filter, ShoppingCart } from 'lucide-react';
import { CustomerAnalytics } from '../../types';
import { adminService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const CustomerManagement: React.FC = () => {
  const [customers, setCustomers] = useState<CustomerAnalytics[]>([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  // Filters & Sorting state
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'customer'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'spending_desc' | 'spending_asc' | 'orders_desc' | 'date_desc'>('spending_desc');

  const loadCustomers = async () => {
    try {
      const analytics = await adminService.getCustomerAnalytics();
      setCustomers(analytics);
    } catch (err) {
      console.error('Failed to load customer analytics:', err);
      showToast('Failed to retrieve customer directory analytics.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const handleRoleChange = async (id: number, currentRole: string) => {
    const nextRole = currentRole === 'admin' ? 'customer' : 'admin';
    if (!window.confirm(`Are you sure you want to change this user's role to ${nextRole}?`)) {
      return;
    }
    try {
      await adminService.updateCustomerRole(id, nextRole);
      showToast(`User role updated to ${nextRole} successfully!`, 'success');
      loadCustomers();
    } catch (err) {
      console.error(err);
      showToast('Failed to change user role permissions.', 'error');
    }
  };

  const handleDeleteCustomer = async (id: number, name: string) => {
    if (!window.confirm(`Are you sure you want to remove the account for "${name}"? This action cannot be undone.`)) {
      return;
    }
    try {
      await adminService.deleteCustomer(id);
      showToast(`User account for "${name}" has been deleted.`, 'info');
      loadCustomers();
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.detail || 'Failed to remove user account.';
      showToast(errMsg, 'error');
    }
  };

  // Filter and sort clientside
  const processedCustomers = customers
    .filter((c) => {
      const matchesSearch = 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.phone || '').includes(searchQuery);

      const matchesRole = roleFilter === 'all' || c.role === roleFilter;

      return matchesSearch && matchesRole;
    })
    .sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'spending_desc') {
        return (b.total_spending || 0) - (a.total_spending || 0);
      }
      if (sortBy === 'spending_asc') {
        return (a.total_spending || 0) - (b.total_spending || 0);
      }
      if (sortBy === 'orders_desc') {
        return (b.total_orders || 0) - (a.total_orders || 0);
      }
      if (sortBy === 'date_desc') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      return 0;
    });

  if (loading) {
    return <Loading message="Opening user accounts directory..." />;
  }

  // Calculate totals for quick metrics header
  const totalCustomersCount = customers.filter(c => c.role === 'customer').length;
  const totalStoreAdmins = customers.filter(c => c.role === 'admin').length;
  const totalSpendingsSum = customers.reduce((sum, c) => sum + (c.total_spending || 0), 0);

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 tracking-tight flex items-center gap-2">
          <Users className="w-6 h-6 text-emerald-600" />
          Customer Directory & Analytics
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Monitor user accounts, view orders counter metrics, check total customer spending values, and manage security roles
        </p>

        {/* Aggregated Quick Metrics Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 mt-4 border-t border-slate-50">
          <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Store Customers</span>
            <p className="text-lg font-black text-slate-800 mt-1">{totalCustomersCount} Accounts</p>
          </div>
          <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Store Admins</span>
            <p className="text-lg font-black text-slate-800 mt-1">{totalStoreAdmins} Admins</p>
          </div>
          <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Gross customer spendings</span>
            <p className="text-lg font-black text-emerald-700 mt-1">₹{totalSpendingsSum.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {/* Filters bar */}
      <div className="bg-white border border-gray-100 p-5 rounded-3xl shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        
        {/* Search */}
        <div className="relative w-full md:max-w-xs">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Search name, email, phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="block w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold text-slate-700"
          />
        </div>

        {/* Sort and Role Filters */}
        <div className="flex flex-wrap w-full md:w-auto gap-3 items-center justify-end">
          <div className="flex items-center gap-1.5 text-slate-400 text-xs font-bold uppercase tracking-wider">
            <Filter className="w-4 h-4" />
            <span>Filters:</span>
          </div>

          {/* Role */}
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as any)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none text-slate-600"
          >
            <option value="all">All Roles</option>
            <option value="customer">Customers Only</option>
            <option value="admin">Admins Only</option>
          </select>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none text-slate-600"
          >
            <option value="spending_desc">Spendings: High to Low</option>
            <option value="spending_asc">Spendings: Low to High</option>
            <option value="orders_desc">Order Count: High to Low</option>
            <option value="date_desc">Registration: Newest First</option>
            <option value="name">Name: A to Z</option>
          </select>
        </div>

      </div>

      {/* Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[900px]">
            <thead className="bg-slate-50 border-b border-gray-100">
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                <th className="px-6 py-4">Customer Details</th>
                <th className="px-6 py-4">Phone</th>
                <th className="px-6 py-4 text-center">Orders Count</th>
                <th className="px-6 py-4 text-right">Total Spendings</th>
                <th className="px-6 py-4">Last Order Date</th>
                <th className="px-6 py-4">Registration</th>
                <th className="px-6 py-4 text-center">Role</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {processedCustomers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-xs text-gray-400">
                    No customers found matching filters.
                  </td>
                </tr>
              ) : (
                processedCustomers.map((cust) => (
                  <tr key={cust.id} className="hover:bg-slate-55/10">
                    
                    {/* Name & Email */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="bg-emerald-100 text-emerald-800 font-extrabold w-9 h-9 rounded-full flex items-center justify-center border border-emerald-200 uppercase text-sm">
                          {cust.name[0]}
                        </div>
                        <div>
                          <span className="font-bold text-gray-800 text-sm block">
                            {cust.name}
                          </span>
                          <span className="text-[11px] text-gray-400 font-semibold block">{cust.email}</span>
                        </div>
                      </div>
                    </td>

                    {/* Phone */}
                    <td className="px-6 py-4">
                      <span className="text-xs text-gray-700 font-semibold">
                        {cust.phone || <span className="text-gray-350 italic">N/A</span>}
                      </span>
                    </td>

                    {/* Orders count */}
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-xl">
                        <ShoppingCart className="w-3.5 h-3.5 text-slate-400" />
                        {cust.total_orders || 0}
                      </span>
                    </td>

                    {/* Spendings */}
                    <td className="px-6 py-4 text-right">
                      <span className="text-sm font-extrabold text-emerald-700">
                        ₹{(cust.total_spending || 0).toFixed(2)}
                      </span>
                    </td>

                    {/* Last order date */}
                    <td className="px-6 py-4">
                      <span className="text-xs text-gray-650 font-semibold">
                        {cust.last_order_date ? (
                          new Date(cust.last_order_date).toLocaleDateString(undefined, {
                            month: 'short', day: 'numeric', year: 'numeric'
                          })
                        ) : (
                          <span className="text-gray-350 italic">No orders</span>
                        )}
                      </span>
                    </td>

                    {/* Joined Date */}
                    <td className="px-6 py-4">
                      <span className="flex items-center gap-1 text-xs text-gray-450 font-semibold">
                        <Calendar className="w-3.5 h-3.5 text-gray-300" />
                        {cust.created_at ? new Date(cust.created_at).toLocaleDateString() : 'N/A'}
                      </span>
                    </td>

                    {/* Role */}
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => handleRoleChange(cust.id, cust.role)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          cust.role === 'admin' 
                            ? 'text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-150' 
                            : 'text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200'
                        }`}
                        title="Click to toggle role permissions"
                      >
                        {cust.role === 'admin' ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                            Admin
                          </>
                        ) : (
                          <>
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            Customer
                          </>
                        )}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end">
                        <button
                          onClick={() => handleDeleteCustomer(cust.id, cust.name)}
                          className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
                          title="Delete User Account"
                        >
                          <Trash2 className="w-4 h-4" />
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

    </div>
  );
};

export default CustomerManagement;
