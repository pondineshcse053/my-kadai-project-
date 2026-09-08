import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User as UserIcon, Phone, MapPin, Lock, Save, Calendar } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { Loading } from '../components/common/Loading';

export const UserProfile: React.FC = () => {
  const { user, isAuthenticated, loading, updateProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      showToast('Please sign in to view your profile.', 'info');
      navigate('/login');
      return;
    }

    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      setAddress(user.address || '');
    }
  }, [user, isAuthenticated, loading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Name is required.', 'error');
      return;
    }
    if (password && password !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const data: any = { name, phone: phone || undefined, address: address || undefined };
      if (password) {
        data.password = password;
      }
      await updateProfile(data);
      showToast('Profile updated successfully!', 'success');
      setPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error(err);
      showToast('Failed to update profile.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loading message="Loading profile details..." fullScreen />;
  }

  if (!user) return null;

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16">
      
      <div className="flex items-center gap-3">
        <div className="bg-emerald-100 text-emerald-800 p-2.5 rounded-2xl">
          <UserIcon className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-gray-800 tracking-tight">
          My Profile Settings
        </h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Info Box */}
        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm text-center flex flex-col items-center">
          <div className="bg-emerald-100 text-emerald-800 font-bold w-20 h-20 rounded-full flex items-center justify-center border-2 border-white shadow-md text-3xl uppercase mb-4">
            {user.name[0]}
          </div>
          <h3 className="font-extrabold text-gray-800 text-base">{user.name}</h3>
          <p className="text-xs text-gray-400 mt-0.5">{user.email}</p>
          <span className="inline-block mt-3 text-[10px] font-extrabold bg-slate-100 text-slate-700 px-3 py-1 rounded-full uppercase tracking-wider">
            {user.role === 'admin' ? 'Store Administrator' : 'Customer'}
          </span>
          <div className="w-full border-t border-gray-50 mt-6 pt-4 text-left text-xs font-semibold text-gray-400 space-y-2">
            <p className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-300" />
              Joined: {new Date(user.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>

        {/* Edit profile form */}
        <form onSubmit={handleSubmit} className="md:col-span-2 bg-white border border-gray-100 p-6 sm:p-8 rounded-3xl shadow-sm space-y-5">
          
          <h3 className="font-extrabold text-gray-800 text-base border-b border-gray-50 pb-3">
            Account Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full name */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
              />
            </div>

            {/* Email (Disabled) */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Email Address</label>
              <input
                type="email"
                disabled
                value={user.email}
                className="mt-1.5 block w-full px-4 py-2.5 bg-gray-100 border border-gray-200 rounded-xl text-sm text-gray-400 cursor-not-allowed"
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Contact Phone</label>
              <div className="mt-1.5 relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Phone className="w-4.5 h-4.5" />
                </div>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  className="block w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            {/* Address */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Shipping Address</label>
              <div className="mt-1.5 relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 pt-2.5 flex items-start pointer-events-none text-gray-400">
                  <MapPin className="w-4.5 h-4.5" />
                </div>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="123 Main Street, Chennai"
                  className="block w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all resize-none"
                />
              </div>
            </div>

            {/* Password Update */}
            <div className="sm:col-span-2 border-t border-gray-50 pt-4 mt-2">
              <h4 className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                Change Password (Leave blank to keep current)
              </h4>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">New Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 block w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm shadow-md shadow-emerald-600/10 transition-colors"
            >
              <Save className="w-4 h-4" />
              {submitting ? 'Saving Changes...' : 'Save Settings'}
            </button>
          </div>

        </form>

      </div>

    </div>
  );
};
export default UserProfile;
