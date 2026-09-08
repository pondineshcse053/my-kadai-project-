import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingCart, Trash2, Plus, Minus, Ticket, X, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { SafeImage } from '../components/common/SafeImage';
import { Loading } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';

export const Cart: React.FC = () => {
  const { 
    cartItems, loading, cartSubtotal, discountAmount, cartTotal, 
    activeCoupon, couponPercentage, updateQuantity, removeFromCart, applyCoupon, removeCoupon 
  } = useCart();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);

  const handleQtyChange = async (cartItemId: number, productId: number, currentQty: number, change: number, stock: number) => {
    const nextQty = currentQty + change;
    if (nextQty < 1) return;
    if (nextQty > stock) {
      showToast(`Only ${stock} units are currently available.`, 'info');
      return;
    }
    try {
      await updateQuantity(cartItemId, productId, nextQty);
    } catch (err) {
      showToast('Failed to update quantity.', 'error');
    }
  };

  const handleRemoveItem = async (cartItemId: number, productId: number, name: string) => {
    try {
      await removeFromCart(cartItemId, productId);
      showToast(`Removed ${name} from cart.`, 'info');
    } catch (err) {
      showToast('Failed to remove item.', 'error');
    }
  };

  const handleCouponSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    
    setCouponError(null);
    const err = await applyCoupon(couponInput.trim());
    if (err) {
      setCouponError(err);
      showToast(err, 'error');
    } else {
      showToast('Coupon applied successfully!', 'success');
      setCouponInput('');
    }
  };

  const handleCheckoutClick = () => {
    if (isAuthenticated) {
      navigate('/checkout');
    } else {
      showToast('Please sign in to complete your checkout.', 'info');
      navigate('/login', { state: { from: { pathname: '/checkout' } } });
    }
  };

  if (loading) {
    return <Loading message="Retrieving your shopping bag..." fullScreen />;
  }

  return (
    <div className="space-y-6 pb-16">
      
      <div className="flex items-center gap-3">
        <div className="bg-emerald-100 text-emerald-800 p-2.5 rounded-2xl">
          <ShoppingCart className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-gray-800 tracking-tight">
          Shopping Cart
        </h1>
      </div>

      {cartItems.length === 0 ? (
        <EmptyState
          title="Your Cart is Empty"
          description="It looks like you haven't added any grocery items yet. Head back to the store to browse our fresh categories."
          icon={ShoppingCart}
          actionLabel="Browse Groceries"
          actionPath="/"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Cart items list */}
          <div className="lg:col-span-2 space-y-4">
            {cartItems.map((item) => {
              const product = item.product;
              const unitPrice = product.discount_price !== null && product.discount_price !== undefined 
                ? product.discount_price 
                : product.price;
              


              return (
                <div 
                  key={item.id}
                  className="bg-white border border-gray-100 p-4 rounded-3xl shadow-sm flex flex-col sm:flex-row items-start sm:items-center gap-4 hover:shadow-md transition-all duration-300"
                >
                  {/* Image */}
                  <div className="w-20 h-20 bg-gray-50 rounded-2xl overflow-hidden flex-shrink-0 border border-gray-100 relative">
                    <SafeImage
                      type="product"
                      contextName={product.name}
                      categoryContextName={product.category?.name}
                      src={product.image_url}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Name and pricing */}
                  <div className="flex-grow min-w-0">
                    <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                      {product.category?.name || 'Grocery'}
                    </span>
                    <h4 className="font-bold text-gray-800 text-sm sm:text-base truncate leading-snug">
                      {product.name}
                    </h4>
                    <p className="text-xs text-gray-400 mt-0.5">
                      ₹{unitPrice} per {product.unit}
                    </p>
                    {product.stock_quantity < 10 && (
                      <span className="text-[9px] font-bold text-amber-500 bg-amber-50 px-1.5 py-0.5 rounded mt-1 inline-block">
                        Only {product.stock_quantity} left
                      </span>
                    )}
                  </div>

                  {/* Quantity and Actions */}
                  <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto border-t sm:border-t-0 pt-3 sm:pt-0">
                    
                    {/* Quantity controls */}
                    <div className="flex items-center border border-gray-200 rounded-xl p-0.5 bg-gray-50">
                      <button
                        onClick={() => handleQtyChange(item.id, product.id, item.quantity, -1, product.stock_quantity)}
                        disabled={item.quantity <= 1}
                        className="p-1.5 hover:bg-white rounded-lg text-gray-500 hover:text-emerald-600 disabled:opacity-30 transition-all"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-extrabold text-xs w-8 text-center text-gray-700">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => handleQtyChange(item.id, product.id, item.quantity, 1, product.stock_quantity)}
                        disabled={item.quantity >= product.stock_quantity}
                        className="p-1.5 hover:bg-white rounded-lg text-gray-500 hover:text-emerald-600 disabled:opacity-30 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Total Price */}
                    <div className="text-right min-w-[70px]">
                      <span className="font-bold text-gray-800 text-sm">
                        ₹{(unitPrice * item.quantity).toFixed(2)}
                      </span>
                    </div>

                    {/* Trash */}
                    <button
                      onClick={() => handleRemoveItem(item.id, product.id, product.name)}
                      className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                      title="Remove Item"
                    >
                      <Trash2 className="w-4.5 h-4.5" />
                    </button>

                  </div>
                </div>
              );
            })}
          </div>

          {/* Order Summary */}
          <div className="space-y-6">
            
            {/* Promo code card */}
            <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
              <h3 className="font-extrabold text-gray-800 text-base flex items-center gap-2">
                <Ticket className="w-5 h-5 text-emerald-600" />
                Apply Coupon
              </h3>
              
              {activeCoupon ? (
                <div className="bg-emerald-50 border border-emerald-100 p-3 rounded-2xl flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                      Active: {activeCoupon}
                    </span>
                    <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">
                      Saving {couponPercentage}% on this order
                    </p>
                  </div>
                  <button 
                    onClick={removeCoupon}
                    className="p-1.5 hover:bg-emerald-100 text-emerald-800 rounded-lg transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCouponSubmit} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter coupon (e.g. WELCOME10)"
                    value={couponInput}
                    onChange={(e) => {
                      setCouponInput(e.target.value);
                      setCouponError(null);
                    }}
                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 flex-grow text-gray-700"
                  />
                  <button 
                    type="submit"
                    className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-4 py-2 rounded-xl text-xs transition-colors"
                  >
                    Apply
                  </button>
                </form>
              )}
              {couponError && (
                <p className="text-[10px] font-bold text-rose-500">{couponError}</p>
              )}
            </div>

            {/* Price details card */}
            <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm space-y-4">
              <h3 className="font-extrabold text-gray-800 text-base">Order Summary</h3>
              
              <div className="space-y-3 pt-2 text-sm text-gray-500 font-medium">
                <div className="flex justify-between">
                  <span>Cart Subtotal</span>
                  <span className="text-gray-800 font-semibold">₹{cartSubtotal.toFixed(2)}</span>
                </div>
                
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-semibold bg-emerald-50 px-3 py-1.5 rounded-xl">
                    <span>Coupon Discount</span>
                    <span>- ₹{discountAmount.toFixed(2)}</span>
                  </div>
                )}
                
                <div className="flex justify-between">
                  <span>Delivery Charges</span>
                  <span className="text-emerald-600 font-bold">FREE</span>
                </div>
                
                <div className="border-t border-gray-100 pt-3 flex justify-between text-base font-extrabold text-gray-800">
                  <span>Total Amount</span>
                  <span className="text-lg text-emerald-700">₹{cartTotal.toFixed(2)}</span>
                </div>
              </div>

              <button
                onClick={handleCheckoutClick}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white py-3.5 rounded-2xl text-sm font-bold tracking-wide shadow-lg shadow-emerald-600/10 transition-colors mt-4"
              >
                Proceed to Checkout
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

          </div>

        </div>
      )}

    </div>
  );
};
export default Cart;
