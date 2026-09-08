import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { WishlistItem } from '../types';
import { wishlistService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../components/common/Toast';
import { Loading } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';
import { SafeImage } from '../components/common/SafeImage';

export const Wishlist: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { loadCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [movingId, setMovingId] = useState<number | null>(null);

  const fetchWishlist = async () => {
    try {
      const data = await wishlistService.list();
      setItems(data);
    } catch (err) {
      console.error('Failed to fetch wishlist:', err);
      showToast('Failed to load wishlist items.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      showToast('Please login to view your wishlist.', 'info');
      navigate('/login');
      return;
    }
    fetchWishlist();
  }, [isAuthenticated, navigate]);

  const handleRemove = async (productId: number, productName: string) => {
    try {
      await wishlistService.remove(productId);
      setItems(items.filter(item => item.product_id !== productId));
      showToast(`Removed "${productName}" from wishlist.`, 'success');
    } catch (err) {
      console.error('Failed to remove from wishlist:', err);
      showToast('Failed to remove item.', 'error');
    }
  };

  const handleMoveToCart = async (productId: number, productName: string) => {
    setMovingId(productId);
    try {
      await wishlistService.moveToCart(productId);
      setItems(items.filter(item => item.product_id !== productId));
      showToast(`Moved "${productName}" to cart successfully!`, 'success');
      await loadCart();
    } catch (err: any) {
      console.error('Failed to move wishlist item to cart:', err);
      const errMsg = err.response?.data?.detail || 'Failed to move item to cart.';
      showToast(errMsg, 'error');
    } finally {
      setMovingId(null);
    }
  };

  if (loading) {
    return <Loading message="Opening your wishlist..." fullScreen />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      <div>
        <h1 className="text-2xl font-extrabold text-gray-800 tracking-tight flex items-center gap-2">
          <Heart className="w-6 h-6 text-rose-500 fill-rose-500" />
          My Wishlist
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Review your favorites, monitor stock levels, and move items to cart when ready.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Your Wishlist is Empty"
          description="You haven't saved any items yet. Browse our store to find organic vegetables, staples, and fresh dairy to add to your favorites!"
          icon={Heart}
          actionLabel="Browse Groceries"
          actionPath="/products"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {items.map((item) => {
            const product = item.product;
            const isOutOfStock = product.stock_quantity <= 0;
            const price = product.discount_price ?? product.price;

            return (
              <div 
                key={item.id} 
                className="bg-white border border-gray-100 rounded-3xl p-5 flex gap-4 hover:shadow-lg transition-all duration-300 relative group overflow-hidden"
              >
                {/* Product Image */}
                <Link to={`/product/${product.id}`} className="w-24 h-24 bg-gray-50 rounded-2xl overflow-hidden flex-shrink-0 relative block">
                  <SafeImage
                    type="product"
                    contextName={product.name}
                    src={product.image_url}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  {isOutOfStock && (
                    <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] flex items-center justify-center">
                      <span className="bg-gray-800 text-[10px] font-bold px-2 py-0.5 rounded text-white uppercase">
                        Sold Out
                      </span>
                    </div>
                  )}
                </Link>

                {/* Details */}
                <div className="flex-grow flex flex-col justify-between min-w-0 py-1">
                  <div>
                    <span className="text-[9px] font-bold text-emerald-600 uppercase tracking-widest block mb-0.5">
                      {product.category?.name || 'Grocery'}
                    </span>
                    <Link to={`/product/${product.id}`} className="hover:text-emerald-600 transition-colors">
                      <h4 className="font-extrabold text-gray-850 text-base leading-tight truncate">
                        {product.name}
                      </h4>
                    </Link>
                    
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="font-extrabold text-gray-800 text-sm">₹{price}</span>
                      {product.discount_price && (
                        <span className="text-xs text-gray-400 line-through">₹{product.price}</span>
                      )}
                      <span className="text-[10px] text-gray-400 font-medium font-semibold uppercase">/ {product.unit}</span>
                    </div>
                  </div>

                  <div className="flex gap-2.5 mt-4">
                    {/* Move to Cart */}
                    <button
                      onClick={() => handleMoveToCart(product.id, product.name)}
                      disabled={isOutOfStock || movingId === product.id}
                      className={`flex-grow py-2 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        isOutOfStock
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/10'
                      }`}
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      {movingId === product.id ? 'Moving...' : 'Move to Cart'}
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => handleRemove(product.id, product.name)}
                      className="p-2 border border-gray-100 hover:bg-rose-50 text-gray-400 hover:text-rose-500 rounded-xl transition-colors cursor-pointer"
                      title="Remove Item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};

export default Wishlist;
