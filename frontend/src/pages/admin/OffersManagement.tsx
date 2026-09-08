import React, { useState, useEffect } from 'react';
import { 
  Gift, Plus, Edit2, Trash2, ToggleLeft, ToggleRight, 
  Upload, X, Save, Calendar, Ticket 
} from 'lucide-react';
import { Offer } from '../../types';
import { offerService, getImageUrl } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const OffersManagement: React.FC = () => {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);

  // Image Upload State
  const [uploadOfferId, setUploadOfferId] = useState<number | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // Form Fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [discountPercentage, setDiscountPercentage] = useState<number>(10);
  const [couponCode, setCouponCode] = useState('');
  const [minPurchaseAmount, setMinPurchaseAmount] = useState<number>(0);
  const [isActive, setIsActive] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { showToast } = useToast();

  const loadOffers = async () => {
    try {
      const allOffers = await offerService.list(true); // Load all offers, including inactive
      setOffers(allOffers);
    } catch (err) {
      console.error('Failed to load offers:', err);
      showToast('Failed to retrieve offers list.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOffers();
  }, []);

  const openAddModal = () => {
    setEditingOffer(null);
    setTitle('');
    setDescription('');
    setDiscountPercentage(10);
    setCouponCode('');
    setMinPurchaseAmount(0);
    setIsActive(true);
    setStartDate('');
    setEndDate('');
    setModalOpen(true);
  };

  const openEditModal = (off: Offer) => {
    setEditingOffer(off);
    setTitle(off.title);
    setDescription(off.description || '');
    setDiscountPercentage(off.discount_percentage);
    setCouponCode(off.coupon_code || '');
    setMinPurchaseAmount(off.min_purchase_amount);
    setIsActive(off.is_active);
    
    // Format dates to ISO strings suitable for input value datetime-local (YYYY-MM-DDTHH:MM)
    if (off.start_date) {
      setStartDate(new Date(off.start_date).toISOString().slice(0, 16));
    } else {
      setStartDate('');
    }
    
    if (off.end_date) {
      setEndDate(new Date(off.end_date).toISOString().slice(0, 16));
    } else {
      setEndDate('');
    }
    
    setModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      const payload = {
        title,
        description: description || undefined,
        discount_percentage: discountPercentage,
        coupon_code: couponCode.trim() ? couponCode.trim().toUpperCase() : undefined,
        min_purchase_amount: minPurchaseAmount,
        is_active: isActive,
        start_date: startDate ? new Date(startDate).toISOString() : undefined,
        end_date: endDate ? new Date(endDate).toISOString() : undefined,
      };

      if (editingOffer) {
        await offerService.update(editingOffer.id, payload);
        showToast('Offer updated successfully!', 'success');
      } else {
        await offerService.create(payload);
        showToast('Offer created successfully!', 'success');
      }
      setModalOpen(false);
      loadOffers();
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.detail || 'Failed to save offer details. Check for duplicate coupon codes.';
      showToast(errMsg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusToggle = async (off: Offer) => {
    try {
      await offerService.update(off.id, { is_active: !off.is_active });
      showToast(`Offer campaign is now ${!off.is_active ? 'Enabled' : 'Disabled'}.`, 'info');
      loadOffers();
    } catch (err) {
      console.error(err);
      showToast('Failed to toggle offer status.', 'error');
    }
  };

  const handleDeleteOffer = async (id: number, title: string) => {
    if (!window.confirm(`Are you sure you want to delete offer "${title}"?`)) {
      return;
    }
    try {
      await offerService.delete(id);
      showToast(`Offer campaign "${title}" removed.`, 'info');
      loadOffers();
    } catch (err) {
      console.error(err);
      showToast('Failed to delete offer.', 'error');
    }
  };

  const handleImageUploadClick = (offId: number) => {
    setUploadOfferId(offId);
    setUploadFile(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploadFile(e.target.files[0]);
    }
  };

  const handleImageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadOfferId || !uploadFile) return;

    setSubmitting(true);
    try {
      await offerService.uploadImage(uploadOfferId, uploadFile);
      showToast('Offer banner image uploaded successfully!', 'success');
      setUploadOfferId(null);
      setUploadFile(null);
      loadOffers();
    } catch (err) {
      console.error(err);
      showToast('Failed to upload banner image.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loading message="Loading promo campaigns dashboard..." />;
  }

  const defaultPlaceholder = 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=400&q=80';

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header and Add button */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 tracking-tight flex items-center gap-2">
            <Gift className="w-6 h-6 text-emerald-600" />
            Offers & Coupons Management
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Configure discount promotions, define active coupon codes, and customize marketing banners
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm shadow-md shadow-emerald-600/10 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Create Offer
        </button>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[850px]">
            <thead className="bg-slate-50 border-b border-gray-100">
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                <th className="px-6 py-4">Banner</th>
                <th className="px-6 py-4">Title / Campaign</th>
                <th className="px-6 py-4 text-center">Coupon Code</th>
                <th className="px-6 py-4 text-center">Discount</th>
                <th className="px-6 py-4 text-center">Min Purchase</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {offers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-400">
                    No active offers or coupons created yet.
                  </td>
                </tr>
              ) : (
                offers.map((off) => (
                  <tr key={off.id} className="hover:bg-slate-55/30">
                    
                    {/* Banner Thumbnail */}
                    <td className="px-6 py-4 flex-shrink-0">
                      <div className="w-16 h-10 rounded-lg overflow-hidden bg-gray-50 border border-gray-100 flex items-center justify-center relative group">
                        <img 
                          src={off.image_url ? getImageUrl(off.image_url) : defaultPlaceholder} 
                          alt={off.title} 
                          className="w-full h-full object-cover"
                        />
                        <button
                          onClick={() => handleImageUploadClick(off.id)}
                          className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                          title="Upload Image"
                        >
                          <Upload className="w-4 h-4" />
                        </button>
                      </div>
                    </td>

                    {/* Title */}
                    <td className="px-6 py-4">
                      <span className="font-bold text-gray-800 text-sm leading-tight block">
                        {off.title}
                      </span>
                      {off.description && (
                        <span className="text-[10px] text-gray-400 block mt-0.5 truncate max-w-[250px]">
                          {off.description}
                        </span>
                      )}
                    </td>

                    {/* Coupon Code */}
                    <td className="px-6 py-4 text-center">
                      {off.coupon_code ? (
                        <span className="font-mono bg-amber-50 border border-amber-100 text-amber-800 px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 justify-center w-max mx-auto">
                          <Ticket className="w-3.5 h-3.5" />
                          {off.coupon_code}
                        </span>
                      ) : (
                        <span className="text-gray-455 text-xs">Direct Promo</span>
                      )}
                    </td>

                    {/* Discount */}
                    <td className="px-6 py-4 text-center font-extrabold text-gray-850">
                      {off.discount_percentage}% OFF
                    </td>

                    {/* Min purchase */}
                    <td className="px-6 py-4 text-center font-semibold text-gray-600">
                      ₹{off.min_purchase_amount}
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4 text-center">
                      <button 
                        onClick={() => handleStatusToggle(off)}
                        className={`inline-flex items-center gap-1 font-bold text-xs px-2.5 py-1 rounded-xl transition-all ${
                          off.is_active 
                            ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100' 
                            : 'text-gray-400 bg-gray-100 hover:bg-gray-200'
                        }`}
                      >
                        {off.is_active ? (
                          <>
                            <ToggleRight className="w-4 h-4 text-emerald-500" />
                            Active
                          </>
                        ) : (
                          <>
                            <ToggleLeft className="w-4 h-4 text-gray-400" />
                            Disabled
                          </>
                        )}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleImageUploadClick(off.id)}
                          className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                          title="Upload Image"
                        >
                          <Upload className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(off)}
                          className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit Details"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteOffer(off.id, off.title)}
                          className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete Campaign"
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

      {/* MODAL FORM: CREATE / EDIT OFFER */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100/50 overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-extrabold text-gray-800 text-lg">
                {editingOffer ? 'Edit Coupon Campaign' : 'Create Offer Promo'}
              </h3>
              <button 
                onClick={() => setModalOpen(false)}
                className="p-1.5 hover:bg-gray-150 rounded-xl text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 overflow-y-auto flex-1 text-sm font-medium text-gray-600">
              
              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Offer Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Grand Diwali Savings Offer"
                  className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe details e.g. Flat 15% off on vegetables above ₹300..."
                  className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Coupon Code */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Coupon Code (Optional)</label>
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="e.g. FESTIVAL20"
                    className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all font-mono uppercase"
                  />
                </div>

                {/* Discount Percentage */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Discount Percentage</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="100"
                    value={discountPercentage}
                    onChange={(e) => setDiscountPercentage(parseFloat(e.target.value) || 0)}
                    className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              {/* Minimum Purchase */}
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Minimum Purchase Amount (₹)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={minPurchaseAmount}
                  onChange={(e) => setMinPurchaseAmount(parseFloat(e.target.value) || 0)}
                  className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Start Date */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Start Date
                  </label>
                  <input
                    type="datetime-local"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1.5 block w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
                  />
                </div>

                {/* End Date */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    End Date
                  </label>
                  <input
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1.5 block w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
                  />
                </div>
              </div>

              {/* Is Active check */}
              <div className="flex items-center gap-3 pt-2">
                <input
                  id="isActiveOff"
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4.5 h-4.5 accent-emerald-600 rounded cursor-pointer"
                />
                <label htmlFor="isActiveOff" className="text-sm font-semibold text-gray-700 cursor-pointer">
                  Activate Offer Campaign (Allow users to apply this coupon)
                </label>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl text-xs shadow-md shadow-emerald-600/10 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  {submitting ? 'Saving...' : 'Save Offer'}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* IMAGE UPLOAD OVERLAY */}
      {uploadOfferId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl border border-gray-100/50 overflow-hidden">
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-extrabold text-gray-800 text-base">
                Upload Promo Banner
              </h3>
              <button 
                onClick={() => setUploadOfferId(null)}
                className="text-gray-400 hover:text-gray-600 transition-colors p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleImageSubmit} className="p-6 space-y-4">
              <div className="border-2 border-dashed border-gray-200 hover:border-emerald-500/50 rounded-2xl p-6 text-center transition-all bg-gray-50 cursor-pointer relative">
                <input
                  type="file"
                  required
                  accept="image/*"
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="space-y-2 text-gray-400 text-xs font-semibold">
                  <Upload className="w-8 h-8 mx-auto text-gray-300" />
                  <p className="text-gray-600">
                    {uploadFile ? uploadFile.name : 'Select or drop an image file'}
                  </p>
                  <p className="text-[10px] text-gray-400 font-medium">PNG, JPG, JPEG up to 5MB</p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setUploadOfferId(null)}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !uploadFile}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl shadow-md disabled:bg-gray-250 disabled:text-gray-400 disabled:cursor-not-allowed transition-all"
                >
                  {submitting ? 'Uploading...' : 'Upload Image'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
export default OffersManagement;
