import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Briefcase, Plus, Search, Trash2, Edit2, Phone, Mail, MapPin, 
  CheckCircle, XCircle, X, Eye
} from 'lucide-react';
import { Supplier } from '../../types';
import { supplierService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const SupplierManagement: React.FC = () => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  
  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadSuppliers = async () => {
    try {
      const data = await supplierService.list();
      setSuppliers(data);
    } catch (err) {
      console.error('Failed to load suppliers:', err);
      showToast('Failed to retrieve suppliers roster.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const resetForm = () => {
    setEditingSupplier(null);
    setName('');
    setCompanyName('');
    setPhone('');
    setWhatsappNumber('');
    setEmail('');
    setAddress('');
    setCity('');
    setPincode('');
    setGstNumber('');
    setNotes('');
    setStatus('active');
  };

  const openAddModal = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEditModal = (sup: Supplier) => {
    setEditingSupplier(sup);
    setName(sup.name);
    setCompanyName(sup.company_name || '');
    setPhone(sup.phone || '');
    setWhatsappNumber(sup.whatsapp_number || '');
    setEmail(sup.email || '');
    setAddress(sup.address || '');
    setCity(sup.city || '');
    setPincode(sup.pincode || '');
    setGstNumber(sup.gst_number || '');
    setNotes(sup.notes || '');
    setStatus(sup.status);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Supplier Name is required.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name,
        company_name: companyName || undefined,
        phone: phone || undefined,
        whatsapp_number: whatsappNumber || undefined,
        email: email || undefined,
        address: address || undefined,
        city: city || undefined,
        pincode: pincode || undefined,
        gst_number: gstNumber || undefined,
        notes: notes || undefined,
        status
      };

      if (editingSupplier) {
        await supplierService.update(editingSupplier.id, payload);
        showToast('Supplier updated successfully!', 'success');
      } else {
        await supplierService.create(payload);
        showToast('New supplier registered successfully!', 'success');
      }
      setModalOpen(false);
      loadSuppliers();
    } catch (err: any) {
      console.error('Failed to save supplier:', err);
      showToast(err.response?.data?.detail || 'Failed to submit supplier record.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number, sname: string) => {
    if (window.confirm(`Are you sure you want to remove supplier "${sname}"?`)) {
      try {
        await supplierService.delete(id);
        showToast('Supplier record deleted.', 'info');
        loadSuppliers();
      } catch (err: any) {
        console.error('Failed to delete supplier:', err);
        showToast(err.response?.data?.detail || 'Cannot delete supplier with active purchase records.', 'error');
      }
    }
  };

  const handleStatusToggle = async (sup: Supplier) => {
    const nextStatus = sup.status === 'active' ? 'inactive' : 'active';
    try {
      await supplierService.update(sup.id, { status: nextStatus });
      showToast(`Supplier status updated to ${nextStatus}!`, 'success');
      loadSuppliers();
    } catch (err) {
      console.error('Failed to toggle status:', err);
      showToast('Failed to toggle supplier status.', 'error');
    }
  };

  // Filter suppliers
  const filteredSuppliers = suppliers.filter(sup => {
    const matchesSearch = sup.name.toLowerCase().includes(search.toLowerCase()) ||
      (sup.company_name && sup.company_name.toLowerCase().includes(search.toLowerCase())) ||
      (sup.phone && sup.phone.includes(search)) ||
      (sup.email && sup.email.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || sup.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return <Loading message="Loading suppliers list..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-emerald-600" />
            Supplier Registry
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Manage product suppliers, record contract details, and view payment dues / transaction history
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer self-start sm:self-auto shadow-md"
        >
          <Plus className="w-4 h-4" /> Add Supplier
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by supplier name, company, phone, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-gray-700 font-medium"
          />
        </div>

        <div className="flex gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700 cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Suppliers Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-500 font-medium min-w-[800px]">
            <thead className="bg-slate-50 border-b border-gray-100">
              <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                <th className="px-6 py-4">Supplier Name</th>
                <th className="px-6 py-4">Company Name</th>
                <th className="px-6 py-4">Contact Info</th>
                <th className="px-6 py-4">Location</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredSuppliers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-gray-400">
                    No suppliers found.
                  </td>
                </tr>
              ) : (
                filteredSuppliers.map((sup) => (
                  <tr key={sup.id} className="hover:bg-slate-55/30 transition-colors">
                    
                    {/* Name */}
                    <td className="px-6 py-4">
                      <div className="font-extrabold text-slate-800 text-sm">
                        {sup.name}
                      </div>
                      <span className="text-[10px] text-gray-400 font-bold block mt-0.5">ID: #SUP{sup.id}</span>
                    </td>

                    {/* Company */}
                    <td className="px-6 py-4">
                      <span className="font-bold text-slate-600 text-xs">
                        {sup.company_name || 'N/A'}
                      </span>
                      {sup.gst_number && (
                        <span className="text-[9px] bg-slate-100 text-slate-500 font-bold block mt-1 px-1.5 py-0.5 rounded w-max">
                          GST: {sup.gst_number}
                        </span>
                      )}
                    </td>

                    {/* Contact */}
                    <td className="px-6 py-4">
                      <div className="space-y-1 text-xs">
                        {sup.phone && (
                          <p className="flex items-center gap-1 font-bold text-slate-700">
                            <Phone className="w-3 h-3 text-emerald-500" />
                            {sup.phone}
                          </p>
                        )}
                        {sup.email && (
                          <p className="flex items-center gap-1 font-semibold text-slate-400">
                            <Mail className="w-3 h-3 text-sky-400" />
                            {sup.email}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Location */}
                    <td className="px-6 py-4">
                      <p className="flex items-start gap-1 text-xs text-slate-500 font-semibold max-w-[200px] truncate">
                        <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                        {sup.city ? `${sup.city}${sup.pincode ? ` - ${sup.pincode}` : ''}` : sup.address || 'N/A'}
                      </p>
                    </td>

                    {/* Status toggle */}
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => handleStatusToggle(sup)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer ${
                          sup.status === 'active' 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                            : 'bg-rose-50 text-rose-700 border-rose-100'
                        }`}
                        title="Click to toggle status"
                      >
                        {sup.status === 'active' ? (
                          <>
                            <CheckCircle className="w-3 h-3" /> Active
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" /> Inactive
                          </>
                        )}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2 items-center">
                        <button
                          onClick={() => navigate(`/admin/suppliers/${sup.id}`)}
                          className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                          title="View Ledger & Stats"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(sup)}
                          className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Edit Details"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(sup.id, sup.name)}
                          className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Remove Supplier"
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

      {/* ADD/EDIT SUPPLIER MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl border border-gray-100/50 overflow-hidden flex flex-col max-h-[90vh]">
            
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-extrabold text-slate-800 text-lg">
                {editingSupplier ? 'Edit Supplier Record' : 'Register New Supplier'}
              </h3>
              <button 
                onClick={() => setModalOpen(false)}
                className="p-1.5 hover:bg-gray-100 rounded-xl text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-2 sm:col-span-1">
                  <label className="block text-xs font-bold text-gray-450 uppercase">Supplier Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="e.g. Dinesh K"
                  />
                </div>
                <div className="space-y-1.5 col-span-2 sm:col-span-1">
                  <label className="block text-xs font-bold text-gray-455 uppercase">Company Name</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="e.g. Sri Balaji Wholesalers"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-2 sm:col-span-1">
                  <label className="block text-xs font-bold text-gray-450 uppercase">Phone Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="e.g. 9876543210"
                  />
                </div>
                <div className="space-y-1.5 col-span-2 sm:col-span-1">
                  <label className="block text-xs font-bold text-gray-450 uppercase">WhatsApp Number</label>
                  <input
                    type="text"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="e.g. 9876543210"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-450 uppercase">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="e.g. supplier@company.com"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-450 uppercase">Address Description</label>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 h-16 resize-none"
                  placeholder="e.g. 24, Bazaar Street"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1.5 col-span-3 sm:col-span-1">
                  <label className="block text-xs font-bold text-gray-455 uppercase">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Erode"
                  />
                </div>
                <div className="space-y-1.5 col-span-3 sm:col-span-1">
                  <label className="block text-xs font-bold text-gray-455 uppercase">Pincode</label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="638001"
                  />
                </div>
                <div className="space-y-1.5 col-span-3 sm:col-span-1">
                  <label className="block text-xs font-bold text-gray-455 uppercase">GST Number</label>
                  <input
                    type="text"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="33AAAAA1111A1Z1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-2 sm:col-span-1">
                  <label className="block text-xs font-bold text-gray-450 uppercase">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div className="space-y-1.5 col-span-2 sm:col-span-1">
                  <label className="block text-xs font-bold text-gray-450 uppercase">Internal Notes</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Special terms, delivery notes..."
                  />
                </div>
              </div>

              <div className="p-6 border-t border-gray-55 bg-slate-50 flex justify-end gap-2 -mx-6 -mb-6 mt-6">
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
                  {submitting ? 'Saving...' : editingSupplier ? 'Update Supplier' : 'Register Supplier'}
                </button>
              </div>
              
            </form>

          </div>
        </div>
      )}

    </div>
  );
};
export default SupplierManagement;
