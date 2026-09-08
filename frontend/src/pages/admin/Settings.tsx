import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Save, Store, Phone, MapPin, Clock } from 'lucide-react';
import { useToast } from '../../components/common/Toast';
import { settingsService } from '../../services/api';
import { Loading } from '../../components/common/Loading';

export const Settings: React.FC = () => {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [address, setAddress] = useState('');
  const [openHours, setOpenHours] = useState('');
  const [defaultLanguage, setDefaultLanguage] = useState('en');
  const [lowStockThreshold, setLowStockThreshold] = useState(10);
  const [deliveryCharge, setDeliveryCharge] = useState(0.0);
  const [currency, setCurrency] = useState('INR');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const data = await settingsService.get();
        setStoreName(data.store_name);
        setPhone(data.store_phone);
        setWhatsappNumber(data.whatsapp_number);
        setAddress(data.store_address);
        setOpenHours(data.business_hours);
        setDefaultLanguage(data.default_language);
        setLowStockThreshold(data.low_stock_threshold);
        setDeliveryCharge(data.delivery_charge);
        setCurrency(data.currency);
      } catch (err) {
        console.error(err);
        showToast('Failed to retrieve store settings.', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      await settingsService.update({
        store_name: storeName,
        store_phone: phone,
        whatsapp_number: whatsappNumber,
        store_address: address,
        business_hours: openHours,
        default_language: defaultLanguage,
        low_stock_threshold: lowStockThreshold,
        delivery_charge: deliveryCharge,
        currency: currency
      });
      showToast('Store settings updated successfully!', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to save settings changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loading message="Loading store parameters..." />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white border border-gray-100 p-6 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-800 tracking-tight flex items-center gap-2">
            <SettingsIcon className="w-6 h-6 text-emerald-600" />
            Store Settings
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Configure default store branding, helpline coordinates, WhatsApp, delivery thresholds, and currency settings.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Helper Box */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4 h-fit">
          <Store className="w-8 h-8 text-emerald-600" />
          <h3 className="font-extrabold text-gray-800 text-sm">Store Settings Help</h3>
          <p className="text-xs text-gray-400 leading-relaxed font-semibold">
            These configurations govern customer receipt invoices, WhatsApp confirmations, default low stock alerts, delivery fees, and business operational hours.
          </p>
        </div>

        {/* Form Card */}
        <form onSubmit={handleSubmit} className="md:col-span-2 bg-white border border-gray-100 p-6 sm:p-8 rounded-3xl shadow-sm space-y-5">
          <h3 className="font-extrabold text-gray-800 text-base border-b border-gray-50 pb-3">Branding & Contact Info</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm font-medium text-gray-600">
            {/* Store name */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Store Name</label>
              <div className="mt-1.5 relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Store className="w-4.5 h-4.5" />
                </div>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
                />
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Contact Number</label>
              <div className="mt-1.5 relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Phone className="w-4.5 h-4.5" />
                </div>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
                />
              </div>
            </div>

            {/* WhatsApp Phone */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">WhatsApp Business Number</label>
              <div className="mt-1.5 relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Phone className="w-4.5 h-4.5 text-emerald-600" />
                </div>
                <input
                  type="text"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
                />
              </div>
            </div>

            {/* Open Hours */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Store Business Hours</label>
              <div className="mt-1.5 relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Clock className="w-4.5 h-4.5" />
                </div>
                <input
                  type="text"
                  required
                  value={openHours}
                  onChange={(e) => setOpenHours(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
                />
              </div>
            </div>

            {/* Address */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Store Address</label>
              <div className="mt-1.5 relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 pt-2.5 flex items-start pointer-events-none text-gray-400">
                  <MapPin className="w-4.5 h-4.5" />
                </div>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all resize-none text-gray-700"
                />
              </div>
            </div>

            <h3 className="sm:col-span-2 font-extrabold text-gray-800 text-base border-b border-gray-50 pb-1 mt-3">Thresholds & Finance</h3>

            {/* Low stock threshold */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Low Stock Warning Threshold</label>
              <input
                type="number"
                required
                min={0}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(parseInt(e.target.value) || 0)}
                className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
              />
            </div>

            {/* Delivery charge */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Delivery Fee (₹)</label>
              <input
                type="number"
                required
                min={0}
                step="0.01"
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(parseFloat(e.target.value) || 0.0)}
                className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
              />
            </div>

            {/* Currency */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Currency</label>
              <input
                type="text"
                required
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-700"
              />
            </div>

            {/* Default language */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Default Language</label>
              <select
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value)}
                className="mt-1.5 block w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-gray-700"
              >
                <option value="en">English (EN)</option>
                <option value="ta">Tamil (தமிழ்)</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm shadow-md shadow-emerald-600/10 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Updating...' : 'Save Settings'}
            </button>
          </div>
        </form>

      </div>

    </div>
  );
};

export default Settings;
