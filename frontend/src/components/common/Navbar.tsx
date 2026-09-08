import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, User, LogOut, Search, Menu, X, LayoutDashboard, ShoppingBag, Globe, Camera, Heart, Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import { ScannerModal } from '../customer/ScannerModal';
import { NotificationsPanel } from './NotificationsPanel';
import { notificationService } from '../../services/api';

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { cartCount } = useCart();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Notifications state
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (isAuthenticated) {
      const fetchUnreadCount = async () => {
        try {
          const res = await notificationService.getUnreadCount();
          setUnreadCount(res.count);
        } catch (e) {
          console.error(e);
        }
      };
      fetchUnreadCount();
      const interval = setInterval(fetchUnreadCount, 30000);
      return () => clearInterval(interval);
    } else {
      setUnreadCount(0);
    }
  }, [isAuthenticated]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setMobileMenuOpen(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
    setDropdownOpen(false);
  };

  return (
    <nav className="bg-white border-b border-gray-100 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          
          {/* Logo */}
          <div className="flex-shrink-0 flex items-center">
            <Link to="/" className="flex items-center gap-2">
              <div className="bg-emerald-600 p-2 rounded-xl text-white">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <span className="font-extrabold text-xl tracking-tight text-emerald-800 hidden sm:block">
                Nellai Sri Sakthi <span className="text-amber-500">Store</span>
              </span>
            </Link>
          </div>

          {/* Navigation Links - Desktop */}
          <div className="hidden md:flex space-x-8 text-sm font-semibold text-gray-600">
            <Link to="/" className="hover:text-emerald-600 transition-colors">{t('home')}</Link>
            <Link to="/categories" className="hover:text-emerald-600 transition-colors">{t('categories')}</Link>
            <Link to="/history" className="hover:text-emerald-600 transition-colors">{t('my_orders')}</Link>
          </div>

          {/* Search bar - Desktop */}
          <form onSubmit={handleSearch} className="hidden md:flex relative max-w-xs w-full items-center">
            <input
              type="text"
              placeholder={t('search_placeholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl py-2 pl-4 pr-16 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
            />
            <div className="absolute right-3 flex items-center gap-1.5 text-gray-400">
              <button 
                type="button" 
                onClick={() => setScannerOpen(true)}
                className="hover:text-emerald-600 p-0.5 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button type="submit" className="hover:text-emerald-600 p-0.5 cursor-pointer">
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Actions */}
          <div className="flex items-center gap-4 relative">
            
            {/* Language Switcher */}
            <button
              onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-bold text-emerald-800 hover:bg-emerald-50 transition-all cursor-pointer shadow-sm bg-white"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-600" />
              <span>{language === 'en' ? 'தமிழ்' : 'EN'}</span>
            </button>

            {/* Wishlist Icon */}
            {isAuthenticated && (
              <Link 
                to="/wishlist" 
                className="p-2 text-gray-605 hover:text-emerald-600 transition-colors relative"
                title="My Wishlist"
              >
                <Heart className="w-6 h-6" />
              </Link>
            )}

            {/* Notifications Dropdown Bell */}
            {isAuthenticated && (
              <div className="relative">
                <button
                  onClick={() => setNotificationsOpen(!notificationsOpen)}
                  className="p-2 text-gray-605 hover:text-emerald-600 transition-colors relative cursor-pointer"
                  title="Notifications"
                >
                  <Bell className="w-6 h-6" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[9px] font-bold rounded-full w-4.5 h-4.5 flex items-center justify-center animate-pulse border-2 border-white">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notificationsOpen && (
                  <NotificationsPanel 
                    onClose={() => setNotificationsOpen(false)} 
                    onUnreadChange={setUnreadCount} 
                  />
                )}
              </div>
            )}

            {/* Cart Icon */}
            <Link to="/cart" className="relative p-2 text-gray-600 hover:text-emerald-600 transition-colors">
              <ShoppingCart className="w-6 h-6" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-amber-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center animate-pulse border-2 border-white">
                  {cartCount}
                </span>
              )}
            </Link>

            {/* Profile Dropdown / Login Button */}
            {isAuthenticated && user ? (
              <div className="relative">
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 p-1.5 rounded-full hover:bg-gray-50 transition-colors"
                >
                  <div className="bg-emerald-100 text-emerald-800 font-bold w-8 h-8 rounded-full flex items-center justify-center border border-emerald-200 uppercase">
                    {user.name[0]}
                  </div>
                  <span className="hidden md:block text-sm font-semibold text-gray-700 max-w-[100px] truncate">
                    {user.name}
                  </span>
                </button>

                {dropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)}></div>
                    <div className="absolute right-0 mt-2 w-56 bg-white border border-gray-100 rounded-2xl shadow-xl z-20 py-2">
                      <div className="px-4 py-2 border-b border-gray-100">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Signed in as</p>
                        <p className="text-sm font-semibold text-gray-900 truncate">{user.email}</p>
                        {user.role === 'admin' && (
                          <span className="inline-block mt-1 text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                            Store Admin
                          </span>
                        )}
                      </div>
                      
                      {user.role === 'admin' && (
                        <Link
                          to="/admin"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 font-medium"
                        >
                          <LayoutDashboard className="w-4 h-4 text-emerald-600" />
                          {t('admin_panel')}
                        </Link>
                      )}
                      
                      <Link
                        to="/profile"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 font-medium"
                      >
                        <User className="w-4 h-4 text-emerald-600" />
                        My Profile
                      </Link>

                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 font-medium text-left border-t border-gray-100"
                      >
                        <LogOut className="w-4 h-4" />
                        {t('logout')}
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-3">
                <Link
                  to="/login"
                  className="text-sm font-semibold text-gray-600 hover:text-emerald-600 transition-colors px-3 py-2"
                >
                  {t('login')}
                </Link>
                <Link
                  to="/register"
                  className="text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors px-4 py-2 rounded-xl shadow-md shadow-emerald-600/10"
                >
                  {t('register')}
                </Link>
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-gray-650 hover:text-emerald-600 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-100 bg-white px-4 py-4 space-y-4">
          <form onSubmit={handleSearch} className="relative flex items-center">
            <input
              type="text"
              placeholder={t('search_placeholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl py-2 pl-4 pr-16 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="absolute right-3 flex items-center gap-1.5 text-gray-400">
              <button 
                type="button" 
                onClick={() => {
                  setMobileMenuOpen(false);
                  setScannerOpen(true);
                }}
                className="hover:text-emerald-600 p-0.5 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button type="submit" className="hover:text-emerald-600 p-0.5 cursor-pointer">
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>

          <div className="flex flex-col gap-3 font-semibold text-gray-600">
            <Link to="/" onClick={() => setMobileMenuOpen(false)} className="hover:text-emerald-600 py-1">{t('home')}</Link>
            <Link to="/categories" onClick={() => setMobileMenuOpen(false)} className="hover:text-emerald-600 py-1">{t('categories')}</Link>
            <Link to="/history" onClick={() => setMobileMenuOpen(false)} className="hover:text-emerald-600 py-1">{t('my_orders')}</Link>
            {isAuthenticated && (
              <>
                <Link to="/wishlist" onClick={() => setMobileMenuOpen(false)} className="hover:text-emerald-600 py-1 flex items-center gap-1">
                  <Heart className="w-4.5 h-4.5 text-rose-500 fill-rose-500" />
                  My Wishlist
                </Link>
                <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="hover:text-emerald-600 py-1">My Profile</Link>
              </>
            )}
            
            {!isAuthenticated && (
              <div className="flex flex-col gap-2 pt-2 border-t border-gray-100">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2 bg-gray-50 rounded-xl text-sm font-semibold hover:bg-gray-100"
                >
                  {t('login')}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2 bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 shadow-md shadow-emerald-600/10"
                >
                  {t('register')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Scanner Modal overlay */}
      <ScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
    </nav>
  );
};

export default Navbar;
