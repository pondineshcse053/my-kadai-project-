import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Grid, Search, ShoppingCart, User } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export const MobileBottomNav: React.FC = () => {
  const { cartCount } = useCart();
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 shadow-lg px-2 py-2">
      <div className="flex items-center justify-around">
        {/* Home */}
        <NavLink
          to="/"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
              isActive ? 'text-emerald-600 font-bold' : 'text-gray-500 hover:text-gray-900 font-medium'
            }`
          }
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">{t('home')}</span>
        </NavLink>

        {/* Categories */}
        <NavLink
          to="/categories"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
              isActive ? 'text-emerald-600 font-bold' : 'text-gray-500 hover:text-gray-900 font-medium'
            }`
          }
        >
          <Grid className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">{t('categories')}</span>
        </NavLink>

        {/* Search */}
        <NavLink
          to="/search"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
              isActive ? 'text-emerald-600 font-bold' : 'text-gray-500 hover:text-gray-900 font-medium'
            }`
          }
        >
          <Search className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">Search</span>
        </NavLink>

        {/* Cart */}
        <NavLink
          to="/cart"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition relative ${
              isActive ? 'text-emerald-600 font-bold' : 'text-gray-500 hover:text-gray-900 font-medium'
            }`
          }
        >
          <div className="relative">
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-rose-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {cartCount > 9 ? '9+' : cartCount}
              </span>
            )}
          </div>
          <span className="text-[10px] mt-0.5">{t('cart')}</span>
        </NavLink>

        {/* Account / Profile */}
        <NavLink
          to={isAuthenticated ? '/profile' : '/login'}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
              isActive ? 'text-emerald-600 font-bold' : 'text-gray-500 hover:text-gray-900 font-medium'
            }`
          }
        >
          <User className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">{isAuthenticated ? 'Profile' : t('login')}</span>
        </NavLink>
      </div>
    </div>
  );
};
