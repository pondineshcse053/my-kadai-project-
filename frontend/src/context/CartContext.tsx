import React, { createContext, useContext, useState, useEffect } from 'react';
import { CartItem, Product, Offer, WishlistItem } from '../types';
import { cartService, offerService, wishlistService } from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from '../components/common/Toast';

interface CartContextType {
  cartItems: CartItem[];
  wishlistItems: WishlistItem[];
  loading: boolean;
  cartCount: number;
  cartSubtotal: number;
  discountAmount: number;
  cartTotal: number;
  activeCoupon: string | null;
  couponPercentage: number;
  addToCart: (product: Product, quantity?: number) => Promise<void>;
  updateQuantity: (cartItemId: number, productId: number, quantity: number) => Promise<void>;
  removeFromCart: (cartItemId: number, productId: number) => Promise<void>;
  clearCart: () => Promise<void>;
  applyCoupon: (code: string) => Promise<string | null>; // Returns error message or null if success
  removeCoupon: () => void;
  syncCartWithBackend: () => Promise<void>;
  toggleWishlist: (productId: number) => Promise<boolean>;
  isWishlisted: (productId: number) => boolean;
  loadCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeCoupon, setActiveCoupon] = useState<string | null>(null);
  const [couponPercentage, setCouponPercentage] = useState<number>(0);
  const [offersList, setOffersList] = useState<Offer[]>([]);

  // Load active offers for coupon validations
  useEffect(() => {
    const loadOffers = async () => {
      try {
        const offers = await offerService.list();
        setOffersList(offers);
      } catch (err) {
        console.error('Failed to load offers in cart:', err);
      }
    };
    loadOffers();
  }, []);

  const loadCart = async () => {
    setLoading(true);
    if (isAuthenticated) {
      try {
        const [items, wishlist] = await Promise.all([
          cartService.list(),
          wishlistService.list()
        ]);
        setCartItems(items);
        setWishlistItems(wishlist);
      } catch (error) {
        console.error('Failed to load backend user data:', error);
      }
    } else {
      setWishlistItems([]);
      // Load guest cart from localStorage
      const guestCartJson = localStorage.getItem('guest_cart');
      if (guestCartJson) {
        try {
          setCartItems(JSON.parse(guestCartJson));
        } catch {
          localStorage.removeItem('guest_cart');
        }
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadCart();
  }, [isAuthenticated]);

  const syncCartWithBackend = async () => {
    const guestCartJson = localStorage.getItem('guest_cart');
    if (guestCartJson) {
      try {
        const guestItems: CartItem[] = JSON.parse(guestCartJson);
        for (const item of guestItems) {
          await cartService.add(item.product_id, item.quantity);
        }
        localStorage.removeItem('guest_cart');
      } catch (e) {
        console.error('Failed to sync guest cart:', e);
      }
      loadCart();
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      syncCartWithBackend();
    }
  }, [isAuthenticated]);

  const addToCart = async (product: Product, quantity = 1) => {
    if (isAuthenticated) {
      await cartService.add(product.id, quantity);
      // Reload cart details
      const items = await cartService.list();
      setCartItems(items);
    } else {
      const existingItemIndex = cartItems.findIndex(item => item.product_id === product.id);
      let updatedItems = [...cartItems];

      if (existingItemIndex > -1) {
        updatedItems[existingItemIndex].quantity += quantity;
      } else {
        const newItem: CartItem = {
          id: -Date.now(),
          user_id: 0,
          product_id: product.id,
          quantity: quantity,
          created_at: new Date().toISOString(),
          product: product
        };
        updatedItems.push(newItem);
      }
      setCartItems(updatedItems);
      localStorage.setItem('guest_cart', JSON.stringify(updatedItems));
    }
  };

  const updateQuantity = async (cartItemId: number, productId: number, quantity: number) => {
    if (isAuthenticated) {
      await cartService.update(cartItemId, quantity);
      const items = await cartService.list();
      setCartItems(items);
    } else {
      const updatedItems = cartItems.map(item => 
          item.product_id === productId ? { ...item, quantity } : item
      );
      setCartItems(updatedItems);
      localStorage.setItem('guest_cart', JSON.stringify(updatedItems));
    }
  };

  const removeFromCart = async (cartItemId: number, productId: number) => {
    if (isAuthenticated) {
      await cartService.remove(cartItemId);
      const items = await cartService.list();
      setCartItems(items);
    } else {
      const updatedItems = cartItems.filter(item => item.product_id !== productId);
      setCartItems(updatedItems);
      localStorage.setItem('guest_cart', JSON.stringify(updatedItems));
    }
  };

  const clearCart = async () => {
    if (isAuthenticated) {
      await cartService.clear();
      setCartItems([]);
    } else {
      setCartItems([]);
      localStorage.removeItem('guest_cart');
    }
    setActiveCoupon(null);
    setCouponPercentage(0);
  };

  const applyCoupon = async (code: string): Promise<string | null> => {
    const offer = offersList.find(o => o.coupon_code?.toUpperCase() === code.toUpperCase() && o.is_active);
    if (!offer) {
      return 'Invalid coupon code or coupon has expired.';
    }

    if (cartSubtotal < offer.min_purchase_amount) {
      return `Minimum purchase amount to use this coupon is ₹${offer.min_purchase_amount}.`;
    }

    setActiveCoupon(offer.coupon_code || code);
    setCouponPercentage(offer.discount_percentage);
    return null;
  };

  const removeCoupon = () => {
    setActiveCoupon(null);
    setCouponPercentage(0);
  };

  const toggleWishlist = async (productId: number): Promise<boolean> => {
    if (!isAuthenticated) {
      showToast('Please login to manage your wishlist.', 'info');
      return false;
    }
    const exists = wishlistItems.some(item => item.product_id === productId);
    try {
      if (exists) {
        await wishlistService.remove(productId);
        setWishlistItems(prev => prev.filter(item => item.product_id !== productId));
        showToast('Removed from wishlist.', 'success');
        return false;
      } else {
        const newItem = await wishlistService.add(productId);
        setWishlistItems(prev => [...prev, newItem]);
        showToast('Added to wishlist!', 'success');
        return true;
      }
    } catch (err) {
      console.error('Error toggling wishlist:', err);
      showToast('Failed to update wishlist.', 'error');
      return exists;
    }
  };

  const isWishlisted = (productId: number): boolean => {
    return wishlistItems.some(item => item.product_id === productId);
  };

  // Calculations
  const cartCount = cartItems.reduce((total, item) => total + item.quantity, 0);
  
  const cartSubtotal = cartItems.reduce((total, item) => {
    const price = item.product.discount_price !== undefined && item.product.discount_price !== null
      ? item.product.discount_price 
      : item.product.price;
    return total + (price * item.quantity);
  }, 0);

  const discountAmount = activeCoupon ? (cartSubtotal * couponPercentage) / 100 : 0;
  const cartTotal = Math.max(cartSubtotal - discountAmount, 0);

  return (
    <CartContext.Provider value={{
      cartItems,
      wishlistItems,
      loading,
      cartCount,
      cartSubtotal,
      discountAmount,
      cartTotal,
      activeCoupon,
      couponPercentage,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      applyCoupon,
      removeCoupon,
      syncCartWithBackend,
      toggleWishlist,
      isWishlisted,
      loadCart
    }}>
      {/* Hidden button for programmatic synchronization across different files */}
      <button id="cart-sync-btn" onClick={loadCart} className="hidden" />
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
