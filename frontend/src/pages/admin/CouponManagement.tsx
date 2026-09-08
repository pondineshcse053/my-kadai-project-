import React, { useState, useEffect } from 'react';
import { Tag, Plus, Edit, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import { Coupon } from '../../types';
import { couponService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const CouponManagement: React.FC = () => {
  const { showToast } = useToast();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  // Form fields
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [percentageDiscount, setPercentageDiscount] = useState(0);
  const [fixedAmountDiscount, setFixedAmountDiscount] = useState(0);
  const [minOrderAmount, setMinOrderAmount] = useState(0);
  const [maxDiscount, setMaxDiscount] = useState(0);
  const [startDate, setStartDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchCoupons = async () => {
    try {
      const data = await couponService.list();
      setCoupons(data);
    } catch (err) {
      console.error(err);
      showToast('Failed to retrieve coupon list.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, []);

  const handleOpenAddModal = () => {
    setEditId(null);
    setCode('');
    setDiscountType('percentage');
    setPercentageDiscount(0);
    setFixedAmountDiscount(0);
    setMinOrderAmount(0);
    setMaxDiscount(0);
    setStartDate('');
    setExpiryDate('');
    setUsageLimit('');
    setIsActive(true);
    setModalOpen(true);
  };

  const handleOpenEditModal = (coupon: Coupon) => {
    setEditId(coupon.id);
    setCode(coupon.code);
    setDiscountType(coupon.discount_type as 'percentage' | 'fixed');
    setPercentageDiscount(coupon.percentage_discount);
    setFixedAmountDiscount(coupon.fixed_amount_discount);
    setMinOrderAmount(coupon.min_order_amount);
    setMaxDiscount(coupon.max_discount);
    setStartDate(coupon.start_date ? coupon.start_date.slice(0, 10) : '');
    setExpiryDate(coupon.expiry_date ? coupon.expiry_date.slice(0, 10) : '');
    setUsageLimit(coupon.usage_limit ? coupon.usage_limit.toString() : '');
    setIsActive(coupon.is_active);
    setModalOpen(true);
  };

  const handleToggleStatus = async (coupon: Coupon) => {
    try {
      const updated = await couponService.update(coupon.id, {
        is_active: !coupon.is_active
      });
      setCoupons(coupons.map(c => c.id === coupon.id ? updated : c));
      showToast(`Coupon '${coupon.code}' ${updated.is_active ? 'enabled' : 'disabled'}!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to update coupon status.', 'error');
    }
  };

  const handleDelete = async (id: number, couponCode: string) => {
    if (!window.confirm(`Are you sure you want to delete coupon '${couponCode}'?`)) return;
    try {
      await couponService.delete(id);
      setCoupons(coupons.filter(c => c.id !== id));
      showToast(`Coupon '${couponCode}' deleted successfully!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to delete coupon.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setSubmitting(true);
    const payload = {
      code: code.trim().toUpperCase(),
      discount_type: discountType,
      percentage_discount: discountType === 'percentage' ? percentageDiscount : 0,
      fixed_amount_discount: discountType === 'fixed' ? fixedAmountDiscount : 0,
      min_order_amount: minOrderAmount,
      max_discount: maxDiscount,
      start_date: startDate ? new Date(startDate).toISOString() : undefined,
      expiry_date: expiryDate ? new Date(expiryDate).toISOString() : undefined,
      usage_limit: usageLimit ? parseInt(usageLimit) : undefined,
      is_active: isActive
    };

    try {
      if (editId !== null) {
        const updated = await couponService.update(editId, payload);
        setCoupons(coupons.map(c => c.id === editId ? updated : c));
        showToast('Coupon updated successfully!', 'success');
      } else {
        const created = await couponService.create(payload);
        setCoupons([created, ...coupons]);
        showToast('Coupon created successfully!', 'success');
      }
      setModalOpen(false);
    } catch (err: any) {
      console.error(err);
      showToast(err.response?.data?.detail || 'Failed to save coupon.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loading message="Opening coupon configurations..." />;
  }

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex justify-between items-center bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <Tag className="w-6 h-6 text-emerald-600" />
            Coupon Management
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Configure discount codes, parameters, percentage vs fixed discounts, and user constraints
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm shadow-md transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Create Coupon
        </button>
      </div>

      {/* Coupons Table */}
      <div className="bg-white border border-gray-150 rounded-3xl shadow-sm overflow-hidden p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-500 font-medium">
            <thead>
              <tr className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">
                <th className="py-3 px-2">Coupon Code</th>
                <th className="py-3">Type</th>
                <th className="py-3 text-right">Value</th>
                <th className="py-3 text-right">Min Order</th>
                <th className="py-3 text-right">Max Discount</th>
                <th className="py-3 text-center">Usage (Limit)</th>
                <th className="py-3">Expiry</th>
                <th className="py-3 text-center">Status</th>
                <th className="py-3 pr-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {coupons.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-xs text-slate-400">
                    No coupons configured yet. Click 'Create Coupon' to add one.
                  </td>
                </tr>
              ) : (
                coupons.map((coupon) => (
                  <tr key={coupon.id} className="hover:bg-slate-50/50">
                    <td className="py-4 px-2 font-mono font-black text-slate-800 text-sm">
                      {coupon.code}
                    </td>
                    <td className="py-4 capitalize font-semibold text-slate-700">
                      {coupon.discount_type}
                    </td>
                    <td className="py-4 text-right font-extrabold text-slate-800">
                      {coupon.discount_type === 'percentage' 
                        ? `${coupon.percentage_discount}%` 
                        : `₹${coupon.fixed_amount_discount}`
                      }
                    </td>
                    <td className="py-4 text-right font-semibold text-slate-700">
                      ₹{coupon.min_order_amount}
                    </td>
                    <td className="py-4 text-right font-semibold text-slate-700">
                      {coupon.max_discount > 0 ? `₹${coupon.max_discount}` : 'N/A'}
                    </td>
                    <td className="py-4 text-center font-bold text-slate-800">
                      {coupon.used_count} / {coupon.usage_limit ?? '∞'}
                    </td>
                    <td className="py-4 text-xs font-semibold text-slate-500">
                      {coupon.expiry_date ? new Date(coupon.expiry_date).toLocaleDateString() : 'Never'}
                    </td>
                    <td className="py-4 text-center">
                      <button 
                        onClick={() => handleToggleStatus(coupon)}
                        className="cursor-pointer inline-flex transition-transform hover:scale-110"
                        title={coupon.is_active ? 'Click to Disable' : 'Click to Enable'}
                      >
                        {coupon.is_active ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <XCircle className="w-5 h-5 text-rose-500" />
                        )}
                      </button>
                    </td>
                    <td className="py-4 pr-2 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleOpenEditModal(coupon)}
                          className="p-1.5 border border-slate-100 hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 rounded-lg cursor-pointer transition-all"
                          title="Edit"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(coupon.id, coupon.code)}
                          className="p-1.5 border border-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-650 rounded-lg cursor-pointer transition-all"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Create / Edit Modal Dialog */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in">
            <div className="p-6 bg-slate-50 border-b border-gray-150 flex items-center justify-between">
              <h3 className="font-extrabold text-slate-800 text-base flex items-center gap-2">
                <Tag className="w-5 h-5 text-emerald-600" />
                {editId ? 'Modify Coupon Details' : 'Create New Coupon'}
              </h3>
              <button 
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 rounded-full cursor-pointer transition-all"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Code */}
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Coupon Code (Alphanumeric)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MEGA50"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="mt-1 block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono font-bold"
                />
              </div>

              {/* Discount Type Selector */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Discount Type</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
                    className="mt-1 block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                </div>
                
                {/* Value Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                    {discountType === 'percentage' ? 'Percentage Value (%)' : 'Fixed Amount (₹)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={discountType === 'percentage' ? '100' : '10000'}
                    required
                    value={discountType === 'percentage' ? percentageDiscount : fixedAmountDiscount}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      if (discountType === 'percentage') setPercentageDiscount(val);
                      else setFixedAmountDiscount(val);
                    }}
                    className="mt-1 block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Minimum Order */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Min Order Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(parseFloat(e.target.value) || 0)}
                    className="mt-1 block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                  />
                </div>

                {/* Maximum Discount */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Max Discount (₹ - 0 for none)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={maxDiscount}
                    onChange={(e) => setMaxDiscount(parseFloat(e.target.value) || 0)}
                    className="mt-1 block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                  />
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Expiry Date</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="mt-1 block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Limit & Status */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Usage Limit (blank for none)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Unlimited"
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    className="mt-1 block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                  />
                </div>
                
                {/* Active check */}
                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="accent-emerald-600 h-4.5 w-4.5"
                    />
                    <span>Coupon Enabled</span>
                  </label>
                </div>
              </div>

              {/* Form Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100 justify-end">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold px-5 py-2.5 rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-xs shadow-md transition-colors cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Save Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default CouponManagement;
