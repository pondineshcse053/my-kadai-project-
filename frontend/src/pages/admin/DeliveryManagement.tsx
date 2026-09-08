import React, { useState, useEffect } from 'react';
import { Truck, Plus, Edit, Trash2, CheckCircle2, XCircle, MapPin, DollarSign, Clock } from 'lucide-react';
import { DeliveryArea } from '../../types';
import { deliveryService } from '../../services/api';
import { Loading } from '../../components/common/Loading';
import { useToast } from '../../components/common/Toast';

export const DeliveryManagement: React.FC = () => {
  const { showToast } = useToast();
  const [areas, setAreas] = useState<DeliveryArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  // Form fields
  const [pincode, setPincode] = useState('');
  const [areaName, setAreaName] = useState('');
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [estimatedDeliveryTime, setEstimatedDeliveryTime] = useState('1-2 hours');
  const [isAvailable, setIsAvailable] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchAreas = async () => {
    try {
      const data = await deliveryService.listAreas();
      setAreas(data);
    } catch (err) {
      console.error(err);
      showToast('Failed to retrieve delivery configurations.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAreas();
  }, []);

  const handleOpenAddModal = () => {
    setEditId(null);
    setPincode('');
    setAreaName('');
    setDeliveryCharge(0);
    setEstimatedDeliveryTime('1-2 hours');
    setIsAvailable(true);
    setModalOpen(true);
  };

  const handleOpenEditModal = (area: DeliveryArea) => {
    setEditId(area.id);
    setPincode(area.pincode);
    setAreaName(area.area_name);
    setDeliveryCharge(area.delivery_charge);
    setEstimatedDeliveryTime(area.estimated_delivery_time);
    setIsAvailable(area.is_available);
    setModalOpen(true);
  };

  const handleToggleStatus = async (area: DeliveryArea) => {
    try {
      const updated = await deliveryService.updateArea(area.id, {
        pincode: area.pincode,
        area_name: area.area_name,
        delivery_charge: area.delivery_charge,
        estimated_delivery_time: area.estimated_delivery_time,
        is_available: !area.is_available
      });
      setAreas(areas.map(a => a.id === area.id ? updated : a));
      showToast(`Pincode '${area.pincode}' delivery availability ${updated.is_available ? 'enabled' : 'disabled'}!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to update delivery availability.', 'error');
    }
  };

  const handleDelete = async (id: number, pincodeVal: string) => {
    if (!window.confirm(`Are you sure you want to delete delivery configurations for pincode '${pincodeVal}'?`)) return;
    try {
      await deliveryService.deleteArea(id);
      setAreas(areas.filter(a => a.id !== id));
      showToast(`Pincode '${pincodeVal}' removed successfully!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to remove delivery pincode.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pincode.trim() || !areaName.trim()) return;

    setSubmitting(true);
    const payload = {
      pincode: pincode.trim(),
      area_name: areaName.trim(),
      delivery_charge: deliveryCharge,
      estimated_delivery_time: estimatedDeliveryTime.trim(),
      is_available: isAvailable
    };

    try {
      if (editId !== null) {
        const updated = await deliveryService.updateArea(editId, payload);
        setAreas(areas.map(a => a.id === editId ? updated : a));
        showToast('Delivery configurations updated!', 'success');
      } else {
        const created = await deliveryService.saveArea(payload);
        setAreas([...areas, created]);
        showToast('New delivery pincode added!', 'success');
      }
      setModalOpen(false);
    } catch (err: any) {
      console.error(err);
      showToast(err.response?.data?.detail || 'Failed to save delivery configuration.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loading message="Opening delivery configurations..." />;
  }

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex justify-between items-center bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <Truck className="w-6 h-6 text-emerald-600" />
            Delivery Management
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Configure delivery coverage areas, pincodes, localized shipping charges, and estimated turnaround times
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm shadow-md transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Pincode
        </button>
      </div>

      {/* Pincodes Table */}
      <div className="bg-white border border-gray-150 rounded-3xl shadow-sm overflow-hidden p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-500 font-medium">
            <thead>
              <tr className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">
                <th className="py-3 px-2">Pincode</th>
                <th className="py-3">Area Name</th>
                <th className="py-3 text-right">Delivery Charge</th>
                <th className="py-3 text-right">Estimated Delivery Time</th>
                <th className="py-3 text-center">Available</th>
                <th className="py-3 pr-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {areas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-xs text-slate-400">
                    No delivery areas configured yet. Click 'Add Pincode' to enable delivery locations.
                  </td>
                </tr>
              ) : (
                areas.map((area) => (
                  <tr key={area.id} className="hover:bg-slate-55/10">
                    <td className="py-4 px-2 font-mono font-black text-slate-800 text-sm">
                      {area.pincode}
                    </td>
                    <td className="py-4 font-semibold text-slate-700">
                      {area.area_name}
                    </td>
                    <td className="py-4 text-right font-extrabold text-slate-800">
                      {area.delivery_charge === 0 
                        ? <span className="text-emerald-600 font-extrabold">FREE</span> 
                        : `₹${area.delivery_charge.toFixed(2)}`
                      }
                    </td>
                    <td className="py-4 text-right font-semibold text-slate-700">
                      {area.estimated_delivery_time}
                    </td>
                    <td className="py-4 text-center">
                      <button 
                        onClick={() => handleToggleStatus(area)}
                        className="cursor-pointer inline-flex transition-transform hover:scale-110"
                        title={area.is_available ? 'Click to Disable' : 'Click to Enable'}
                      >
                        {area.is_available ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <XCircle className="w-5 h-5 text-rose-500" />
                        )}
                      </button>
                    </td>
                    <td className="py-4 pr-2 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleOpenEditModal(area)}
                          className="p-1.5 border border-slate-100 hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 rounded-lg cursor-pointer transition-all"
                          title="Edit"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(area.id, area.pincode)}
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

      {/* Modal Dialog Form */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            <div className="p-6 bg-slate-50 border-b border-gray-150 flex items-center justify-between">
              <h3 className="font-extrabold text-slate-800 text-base flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-600" />
                {editId ? 'Modify Delivery Area' : 'Add Supported Pincode'}
              </h3>
              <button 
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 rounded-full cursor-pointer transition-all"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Pincode */}
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Delivery Pincode (6 digits)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 600020"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g,''))}
                  maxLength={6}
                  className="mt-1 block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono font-bold"
                />
              </div>

              {/* Area Name */}
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Area Name / Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Adyar, Chennai"
                  value={areaName}
                  onChange={(e) => setAreaName(e.target.value)}
                  className="mt-1 block w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                />
              </div>

              {/* Delivery Charge */}
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Delivery Charge (₹ - 0 for Free)</label>
                <div className="relative mt-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <DollarSign className="w-4 h-4" />
                  </div>
                  <input
                    type="number"
                    min="0"
                    required
                    value={deliveryCharge}
                    onChange={(e) => setDeliveryCharge(parseFloat(e.target.value) || 0)}
                    className="block w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                  />
                </div>
              </div>

              {/* Estimated Delivery Time */}
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Estimated Delivery Time</label>
                <div className="relative mt-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Clock className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1-2 Hours, Next Day"
                    value={estimatedDeliveryTime}
                    onChange={(e) => setEstimatedDeliveryTime(e.target.value)}
                    className="block w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                  />
                </div>
              </div>

              {/* Status */}
              <div className="flex items-center pt-2">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                    className="accent-emerald-600 h-4.5 w-4.5"
                  />
                  <span>Pincode Delivery Active</span>
                </label>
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
                  {submitting ? 'Saving...' : 'Save Area'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default DeliveryManagement;
