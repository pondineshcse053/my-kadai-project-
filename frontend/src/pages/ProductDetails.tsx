import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShoppingCart, Plus, Minus, ShieldCheck, Truck, RotateCcw, Heart, Star, Trash2, Edit3, MessageSquare, AlertTriangle, AlertCircle, ShoppingBag } from 'lucide-react';
import { Product, Review, ProductReviewsSummary, StarDistribution } from '../types';
import { productService, reviewService, orderService } from '../services/api';
import { SafeImage } from '../components/common/SafeImage';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { Loading } from '../components/common/Loading';

export const ProductDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { addToCart, cartItems, toggleWishlist, isWishlisted } = useCart();
  const { showToast } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  
  // Reviews state
  const [reviewsSummary, setReviewsSummary] = useState<ProductReviewsSummary | null>(null);
  const [hasPurchased, setHasPurchased] = useState(false);
  const [userReview, setUserReview] = useState<Review | null>(null);
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [isEditingReview, setIsEditingReview] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);

  const loadProductAndReviews = async () => {
    if (!id) return;
    try {
      const prodId = parseInt(id);
      const [prod, summary] = await Promise.all([
        productService.get(prodId),
        reviewService.listForProduct(prodId)
      ]);
      setProduct(prod);
      setReviewsSummary(summary);
      
      // If user is authenticated, check purchase status and if they already reviewed
      if (isAuthenticated && user) {
        // Find if user already submitted a review
        const existing = summary.reviews.find(r => r.user_id === user.id);
        if (existing) {
          setUserReview(existing);
          setRatingInput(existing.rating);
          setCommentInput(existing.comment || '');
        } else {
          setUserReview(null);
        }

        // Check purchase status in orders
        try {
          const orders = await orderService.list();
          const purchased = orders.some(o => 
            o.status === 'Delivered' && 
            o.items.some(item => item.product_id === prodId)
          );
          setHasPurchased(purchased);
        } catch (e) {
          console.error('Failed to verify customer purchase status:', e);
        }
      }
    } catch (err) {
      console.error('Failed to load product details:', err);
      showToast('Product not found or has been removed.', 'error');
      navigate('/products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProductAndReviews();
  }, [id, isAuthenticated, user]);

  const handleQuantityChange = (val: number) => {
    if (!product) return;
    const nextQty = quantity + val;
    if (nextQty >= 1 && nextQty <= Math.min(product.stock_quantity, 20)) {
      setQuantity(nextQty);
    }
  };

  const handleAddToCart = async () => {
    if (!product || isExpired || isOutOfStock) return;
    try {
      await addToCart(product, quantity);
      showToast(`Added ${quantity} ${product.name} to cart!`, 'success');
      setQuantity(1);
    } catch (err) {
      showToast('Failed to add items to cart.', 'error');
    }
  };

  const handleBuyNow = async () => {
    if (!product || isExpired || isOutOfStock) return;
    setBuyingNow(true);
    try {
      await addToCart(product, quantity);
      showToast(`Added to cart! Navigating to checkout...`, 'success');
      navigate('/checkout');
    } catch (err) {
      showToast('Failed to start Buy Now checkout.', 'error');
    } finally {
      setBuyingNow(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!product) return;
    await toggleWishlist(product.id);
  };

  // Review Form submission
  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmitLoading(true);
    try {
      if (userReview) {
        // Edit review
        await reviewService.update(userReview.id, {
          rating: ratingInput,
          comment: commentInput
        });
        showToast('Review updated successfully!', 'success');
        setIsEditingReview(false);
      } else {
        // Submit new review
        await reviewService.submit({
          product_id: product.id,
          rating: ratingInput,
          comment: commentInput
        });
        showToast('Review submitted successfully! Thank you.', 'success');
      }
      // Reload reviews
      const summary = await reviewService.listForProduct(product.id);
      setReviewsSummary(summary);
      const existing = summary.reviews.find(r => r.user_id === user?.id);
      if (existing) {
        setUserReview(existing);
      }
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.detail || 'Failed to submit review.';
      showToast(errMsg, 'error');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleReviewDelete = async () => {
    if (!userReview || !product) return;
    if (!window.confirm('Are you sure you want to delete your review?')) return;
    setSubmitLoading(true);
    try {
      await reviewService.delete(userReview.id);
      showToast('Review deleted.', 'success');
      setUserReview(null);
      setCommentInput('');
      setRatingInput(5);
      
      // Reload reviews
      const summary = await reviewService.listForProduct(product.id);
      setReviewsSummary(summary);
    } catch (err) {
      console.error(err);
      showToast('Failed to delete review.', 'error');
    } finally {
      setSubmitLoading(false);
    }
  };

  if (loading) {
    return <Loading message="Inspecting product quality..." fullScreen />;
  }

  if (!product) {
    return null;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const isExpired = product.expiry_date ? product.expiry_date < todayStr : false;
  const isOutOfStock = product.stock_quantity <= 0;
  const threshold = product.minimum_stock ?? 10;
  const isLowStock = product.stock_quantity > 0 && product.stock_quantity < threshold;
  const wishlisted = isWishlisted(product.id);

  // Check if item is already in cart
  const cartItem = cartItems.find(item => item.product_id === product.id);
  const qtyInCart = cartItem ? cartItem.quantity : 0;

  // Calculate discount percentage
  let discountPercentage = 0;
  if (product.discount_price && product.price > 0) {
    discountPercentage = Math.round(
      ((product.price - product.discount_price) / product.price) * 100
    );
  }

  return (
    <div className="space-y-8 pb-16">
      
      {/* Back button */}
      <button 
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-emerald-600 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to listings
      </button>

      <div className="bg-white border border-gray-100 rounded-3xl overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-2 gap-8 p-6 md:p-10">
        
        {/* Left Column: Image Container */}
        <div className="bg-gray-50 rounded-2xl overflow-hidden relative aspect-square flex items-center justify-center border border-gray-100">
          {discountPercentage > 0 && (
            <span className="absolute top-6 left-6 bg-rose-500 text-white text-xs font-bold px-3 py-1.5 rounded-xl z-10 shadow-sm animate-pulse">
              SAVE {discountPercentage}%
            </span>
          )}
          
          <button
            onClick={handleToggleWishlist}
            className="absolute top-6 right-6 p-2.5 bg-white hover:bg-slate-50 text-rose-500 rounded-full z-10 shadow-md hover:scale-110 transition-all cursor-pointer border border-gray-100"
            title={wishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
          >
            <Heart className={`w-5 h-5 ${wishlisted ? 'fill-rose-500 text-rose-500' : 'text-gray-400'}`} />
          </button>

          <SafeImage
            type="product"
            contextName={product.name}
            categoryContextName={product.category?.name}
            src={product.image_url}
            className="w-full h-full object-cover"
            containerClassName="absolute inset-0 w-full h-full"
          />
          
          {isExpired ? (
            <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] flex flex-col items-center justify-center p-4">
              <span className="bg-red-650 text-white text-xs font-bold px-3.5 py-2 rounded-xl uppercase tracking-wider flex items-center gap-1.5 shadow-md">
                <AlertCircle className="w-4 h-4" />
                Product Expired
              </span>
              <p className="text-red-500 text-xs mt-2 font-bold">Cannot be purchased</p>
            </div>
          ) : isOutOfStock ? (
            <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] flex items-center justify-center">
              <span className="bg-gray-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl uppercase tracking-wider">
                Out of Stock
              </span>
            </div>
          ) : null}
        </div>

        {/* Right Column: Details */}
        <div className="flex flex-col justify-between">
          
          <div className="space-y-4">
            
            {/* Category & Brand tag */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-xl w-max block">
                {product.category?.name || 'Grocery'}
              </span>
              {product.brand && (
                <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1 rounded-xl">
                  Brand: <strong className="text-gray-900">{product.brand}</strong>
                </span>
              )}
            </div>

            {/* Title & Tamil Name */}
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-gray-800 tracking-tight leading-tight">
                {product.name}
              </h1>
              {product.name_ta && (
                <p className="text-lg md:text-xl font-bold text-emerald-700 font-serif mt-1">
                  {product.name_ta}
                </p>
              )}
            </div>

            {/* Rating Summary Link */}
            {reviewsSummary && reviewsSummary.total_reviews > 0 && (
              <div className="flex items-center gap-1.5 text-sm">
                <div className="flex text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star 
                      key={i} 
                      className={`w-4 h-4 ${i < Math.round(reviewsSummary.average_rating) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'}`} 
                    />
                  ))}
                </div>
                <span className="font-extrabold text-gray-700">{reviewsSummary.average_rating}</span>
                <span className="text-gray-400">({reviewsSummary.total_reviews} reviews)</span>
              </div>
            )}

            {/* Unit */}
            <p className="text-sm font-semibold text-gray-400">
              Unit: <span className="text-gray-700 font-bold">{product.unit}</span>
            </p>

            {/* Expiry display */}
            {product.expiry_date && (
              <p className="text-xs font-semibold text-gray-400 flex items-center gap-1">
                Expiry Date:{' '}
                <span className={`font-bold ${isExpired ? 'text-red-500' : 'text-gray-700'}`}>
                  {product.expiry_date}
                </span>
                {isExpired && <span className="text-[10px] text-red-500 font-bold uppercase tracking-wider">(Expired)</span>}
              </p>
            )}

            {/* Price section */}
            <div className="flex items-baseline gap-3 pt-2">
              <span className="text-3xl font-black text-gray-900">
                ₹{product.discount_price !== null && product.discount_price !== undefined ? product.discount_price : product.price}
              </span>
              {(product.discount_price !== null && product.discount_price !== undefined) && (
                <span className="text-lg text-gray-400 line-through font-medium">
                  ₹{product.price}
                </span>
              )}
              <span className="text-xs text-gray-400 font-bold uppercase tracking-wider ml-1">
                (Inclusive of all taxes)
              </span>
            </div>

            {/* Stock indicator */}
            <div className="pt-2">
              {isExpired ? (
                <span className="text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-xl flex items-center gap-1.5 w-max">
                  <AlertCircle className="w-4 h-4" />
                  Cannot Purchase Expired Products
                </span>
              ) : isOutOfStock ? (
                <span className="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl flex items-center gap-1.5 w-max">
                  <AlertTriangle className="w-4 h-4" />
                  Currently Out of Stock
                </span>
              ) : isLowStock ? (
                <span className="text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1.5 rounded-xl animate-pulse w-max block">
                  Hurry! Only {product.stock_quantity} left in stock
                </span>
              ) : (
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-xl w-max block">
                  In Stock ({product.stock_quantity} units available)
                </span>
              )}
            </div>

            {/* Description */}
            <div className="pt-4 border-t border-gray-50 space-y-2">
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Product Information</h4>
              <p className="text-sm text-gray-600 leading-relaxed">
                {product.description || 'No description provided for this grocery item. Rest assured, all items sold in our store are handpicked for quality and freshness.'}
              </p>
            </div>

          </div>

          {/* Cart Quantity and Add / Buy Now Buttons */}
          {!isExpired && (
            <div className="pt-8 mt-6 border-t border-gray-100 space-y-4">
              
              {qtyInCart > 0 && (
                <p className="text-xs font-bold text-amber-600">
                  ✓ Currently in Cart: {qtyInCart}
                </p>
              )}

              <div className="flex flex-col sm:flex-row items-center gap-4">
                
                {/* Quantity selector */}
                {!isOutOfStock && (
                  <div className="flex items-center border border-gray-200 rounded-2xl p-1 bg-gray-50 flex-shrink-0">
                    <button
                      onClick={() => handleQuantityChange(-1)}
                      disabled={quantity <= 1}
                      className="p-2 hover:bg-white hover:text-emerald-600 rounded-xl transition-all disabled:opacity-50"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-extrabold text-sm w-10 text-center text-gray-800">
                      {quantity}
                    </span>
                    <button
                      onClick={() => handleQuantityChange(1)}
                      disabled={quantity >= Math.min(product.stock_quantity, 20)}
                      className="p-2 hover:bg-white hover:text-emerald-600 rounded-xl transition-all disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Add to cart button */}
                <button
                  onClick={handleAddToCart}
                  disabled={isOutOfStock}
                  className={`w-full flex items-center justify-center gap-2 py-3.5 px-6 border border-transparent rounded-2xl text-sm font-bold text-white transition-all shadow-lg cursor-pointer ${
                    isOutOfStock
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed shadow-none'
                      : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/10'
                  }`}
                >
                  <ShoppingCart className="w-4 h-4" />
                  {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
                </button>

                {/* Buy Now button */}
                {!isOutOfStock && (
                  <button
                    onClick={handleBuyNow}
                    disabled={buyingNow}
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-6 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl text-sm font-bold shadow-lg shadow-amber-500/10 transition-all cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {buyingNow ? 'Processing...' : 'Buy Now'}
                  </button>
                )}

              </div>

            </div>
          )}

        </div>

      </div>

      {/* Trust factors */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-gray-100 p-5 rounded-2xl flex items-center gap-4 shadow-sm">
          <Truck className="w-8 h-8 text-emerald-600 flex-shrink-0" />
          <div>
            <h4 className="font-bold text-gray-800 text-sm">Same Day Delivery</h4>
            <p className="text-xs text-gray-400 mt-0.5">Order before 2 PM to get same-day delivery</p>
          </div>
        </div>
        <div className="bg-white border border-gray-100 p-5 rounded-2xl flex items-center gap-4 shadow-sm">
          <ShieldCheck className="w-8 h-8 text-emerald-600 flex-shrink-0" />
          <div>
            <h4 className="font-bold text-gray-800 text-sm">Quality Checked</h4>
            <p className="text-xs text-gray-400 mt-0.5">Checked thoroughly before packing</p>
          </div>
        </div>
        <div className="bg-white border border-gray-100 p-5 rounded-2xl flex items-center gap-4 shadow-sm">
          <RotateCcw className="w-8 h-8 text-emerald-600 flex-shrink-0" />
          <div>
            <h4 className="font-bold text-gray-800 text-sm">Return Policy</h4>
            <p className="text-xs text-gray-400 mt-0.5">Easy returns if items are damaged/unsatisfactory</p>
          </div>
        </div>
      </div>

      {/* Reviews & Ratings Section */}
      {reviewsSummary && (
        <div className="bg-white border border-gray-100 rounded-3xl p-6 md:p-10 shadow-sm space-y-8">
          
          <div className="border-b border-gray-50 pb-5">
            <h3 className="text-lg md:text-xl font-extrabold text-gray-850 tracking-tight flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-emerald-600" />
              Customer Reviews & Ratings
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Reviews Summary Stats Card */}
            <div className="bg-slate-50 border border-slate-100 p-6 rounded-3xl flex flex-col justify-center text-center space-y-4">
              <div>
                <p className="text-4xl font-black text-gray-850">{reviewsSummary.average_rating}</p>
                <div className="flex justify-center text-amber-400 mt-2">
                  {[...Array(5)].map((_, i) => (
                    <Star 
                      key={i} 
                      className={`w-5 h-5 ${i < Math.round(reviewsSummary.average_rating) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'}`} 
                    />
                  ))}
                </div>
                <p className="text-xs text-gray-400 font-bold mt-2 uppercase tracking-wider">
                  Average Rating ({reviewsSummary.total_reviews} reviews)
                </p>
              </div>

              {/* Star distribution */}
              <div className="space-y-2 pt-4 border-t border-gray-200/50">
                {[5, 4, 3, 2, 1].map((star) => {
                  const key = `stars_${star}` as keyof StarDistribution;
                  const count = reviewsSummary.star_distribution[key] || 0;
                  const percent = reviewsSummary.total_reviews > 0 ? (count / reviewsSummary.total_reviews) * 100 : 0;
                  return (
                    <div key={star} className="flex items-center gap-2 text-xs font-semibold text-gray-500">
                      <span className="w-3 text-right">{star}</span>
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <div className="flex-grow bg-gray-200 h-2 rounded-full overflow-hidden">
                        <div 
                          className="bg-amber-400 h-full rounded-full" 
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <span className="w-6 text-left text-gray-400">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Reviews List & Write Review */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Write Review Form */}
              {isAuthenticated && (hasPurchased || userReview) && (
                <div className="bg-emerald-50/20 border border-emerald-500/10 p-6 rounded-3xl space-y-4">
                  <h4 className="font-extrabold text-sm text-gray-800 flex items-center gap-1.5">
                    <Edit3 className="w-4 h-4 text-emerald-600" />
                    {userReview ? 'Edit Your Review' : 'Share Your Experience'}
                  </h4>

                  <form onSubmit={handleReviewSubmit} className="space-y-4">
                    {/* Star Rating Select */}
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Your Rating:</span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRatingInput(star)}
                            className="p-1 text-amber-400 hover:scale-110 transition-all cursor-pointer"
                          >
                            <Star 
                              className={`w-6 h-6 ${star <= ratingInput ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} 
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Comment text */}
                    <div>
                      <textarea
                        rows={3}
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        placeholder="Write your review here... How was the quality? Did it arrive fresh?"
                        className="block w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700 resize-none"
                      />
                    </div>

                    <div className="flex justify-between items-center">
                      <button
                        type="submit"
                        disabled={submitLoading}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl text-xs shadow-md transition-colors cursor-pointer"
                      >
                        {submitLoading ? 'Submitting...' : userReview ? 'Save Changes' : 'Submit Review'}
                      </button>

                      {userReview && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setIsEditingReview(!isEditingReview)}
                            className="border border-gray-200 hover:bg-gray-50 text-gray-600 font-bold px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleReviewDelete}
                            disabled={submitLoading}
                            className="bg-rose-500 hover:bg-rose-600 text-white font-bold px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete Review
                          </button>
                        </div>
                      )}
                    </div>
                  </form>
                </div>
              )}

              {/* Reviews List */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">All Customer Comments</h4>
                
                {reviewsSummary.reviews.length === 0 ? (
                  <div className="text-center py-12 text-gray-400 text-sm">
                    No reviews yet for this product. Be the first to order and review it!
                  </div>
                ) : (
                  <div className="space-y-4 divide-y divide-gray-100 max-h-96 overflow-y-auto pr-2">
                    {reviewsSummary.reviews.map((rev, idx) => (
                      <div key={rev.id} className={`pt-4 ${idx === 0 ? 'pt-0 border-t-0' : ''} space-y-2`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <h5 className="font-bold text-gray-800 text-sm">{rev.user?.name}</h5>
                            <div className="flex text-amber-400 mt-1">
                              {[...Array(5)].map((_, i) => (
                                <Star 
                                  key={i} 
                                  className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-200'}`} 
                                />
                              ))}
                            </div>
                          </div>
                          <span className="text-[10px] text-gray-400 font-semibold">
                            {new Date(rev.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        {rev.comment && (
                          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed font-medium">
                            {rev.comment}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

          </div>

        </div>
      )}

    </div>
  );
};

export default ProductDetails;
