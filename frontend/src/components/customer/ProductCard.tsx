import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, ShoppingCart, Heart } from 'lucide-react';
import { Product } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { useCart } from '../../context/CartContext';
import { useToast } from '../common/Toast';
import { useLanguage } from '../../context/LanguageContext';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { addToCart, cartItems, toggleWishlist, isWishlisted } = useCart();
  const { showToast } = useToast();
  const { language, t } = useLanguage();
  
  const isOutOfStock = product.stock_quantity <= 0;
  const threshold = product.minimum_stock ?? 10;
  const isLowStock = product.stock_quantity > 0 && product.stock_quantity < threshold;
  const wishlisted = isWishlisted(product.id);
  
  // Check if item is already in cart
  const cartItem = cartItems.find(item => item.product_id === product.id);
  const quantityInCart = cartItem ? cartItem.quantity : 0;

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (isOutOfStock) return;
    
    try {
      await addToCart(product, 1);
      showToast(`Added ${product.name} to cart!`, 'success');
    } catch (err) {
      showToast('Failed to add item to cart.', 'error');
    }
  };

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWishlist(product.id);
  };

  // Calculate discount percentage
  let discountPercentage = 0;
  if (product.discount_price && product.price > 0) {
    discountPercentage = Math.round(
      ((product.price - product.discount_price) / product.price) * 100
    );
  }

  return (
    <div className="group bg-white border border-gray-100 rounded-3xl overflow-hidden hover:shadow-xl transition-all duration-300 flex flex-col h-full relative">
      
      {/* Discount Badge */}
      {discountPercentage > 0 && (
        <span className="absolute top-4 left-4 bg-rose-500 text-white text-xs font-bold px-2.5 py-1 rounded-xl z-10 shadow-sm animate-pulse">
          {discountPercentage}% OFF
        </span>
      )}

      {/* Wishlist Button */}
      <button
        onClick={handleToggleWishlist}
        className="absolute top-4 right-4 p-2 bg-white/80 hover:bg-white text-rose-500 rounded-full z-10 shadow-sm hover:scale-110 transition-all cursor-pointer backdrop-blur-[2px]"
        title={wishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
      >
        <Heart className={`w-4.5 h-4.5 transition-all ${wishlisted ? 'fill-rose-500 text-rose-500' : 'text-gray-400 group-hover:text-rose-400'}`} />
      </button>

      {/* Product Image Link */}
      <Link to={`/product/${product.id}`} className="block relative pt-[75%] bg-gray-50 overflow-hidden">
        <SafeImage
          type="product"
          contextName={product.name}
          categoryContextName={product.category?.name}
          src={product.image_url}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          containerClassName="absolute inset-0 w-full h-full"
        />
        {isOutOfStock && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] flex items-center justify-center">
            <span className="bg-gray-800 text-white text-xs font-bold px-3 py-1.5 rounded-xl uppercase tracking-wider">
              {t('out_of_stock')}
            </span>
          </div>
        )}
      </Link>

      {/* Product Info */}
      <div className="p-5 flex-grow flex flex-col">
        
        {/* Category & Brand Tag */}
        <div className="flex items-center justify-between mb-1 gap-1">
          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest block truncate">
            {product.category?.name || 'Grocery'}
          </span>
          {product.brand && (
            <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded shrink-0">
              {product.brand}
            </span>
          )}
        </div>

        {/* Product Name */}
        <Link to={`/product/${product.id}`} className="hover:text-emerald-600 transition-colors">
          <h4 className="font-bold text-gray-800 text-sm sm:text-base leading-tight line-clamp-1">
            {language === 'ta' && product.name_ta ? product.name_ta : product.name}
          </h4>
          {product.name_ta && (
            <p className="text-xs text-emerald-700 font-medium line-clamp-1 mt-0.5">
              {language === 'ta' ? product.name : product.name_ta}
            </p>
          )}
        </Link>

        {/* Description - short */}
        {product.description && (
          <p className="text-xs text-gray-400 mt-1 line-clamp-1 flex-grow">
            {product.description}
          </p>
        )}

        {/* Stock status indicator */}
        {isLowStock && (
          <span className="text-[10px] font-bold text-amber-500 mt-2 bg-amber-50 px-2 py-0.5 rounded-lg w-max">
            {t('low_stock')}: {product.stock_quantity} {t(product.unit)}
          </span>
        )}

        {/* Price & Cart Action */}
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-50">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-gray-900 text-lg">
                ₹{product.discount_price !== null && product.discount_price !== undefined ? product.discount_price : product.price}
              </span>
              {(product.discount_price !== null && product.discount_price !== undefined) && (
                <span className="text-xs text-gray-400 line-through">
                  ₹{product.price}
                </span>
              )}
            </div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
              Per {t(product.unit)}
            </span>
          </div>

          <button
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            className={`p-2.5 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
              isOutOfStock
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : quantityInCart > 0
                ? 'bg-amber-500 text-white hover:bg-amber-600 shadow-md shadow-amber-500/10'
                : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/10'
            }`}
            title={quantityInCart > 0 ? `In Cart: ${quantityInCart}` : t('add_to_cart')}
          >
            {quantityInCart > 0 ? (
              <div className="flex items-center gap-1 px-1">
                <ShoppingCart className="w-4 h-4" />
                <span className="text-xs font-bold">{quantityInCart}</span>
              </div>
            ) : (
              <Plus className="w-4 h-4" />
            )}
          </button>
        </div>

      </div>

    </div>
  );
};

export default ProductCard;
