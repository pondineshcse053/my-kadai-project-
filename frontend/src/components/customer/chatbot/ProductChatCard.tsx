import React, { useState } from 'react';
import { ShoppingCart, Check, ExternalLink, AlertCircle } from 'lucide-react';
import { ChatProductItem } from '../../../types';
import { SafeImage } from '../../common/SafeImage';
import { Link } from 'react-router-dom';

interface ProductChatCardProps {
  product: ChatProductItem;
  onAddToCart?: (product: ChatProductItem, quantity: number) => Promise<void> | void;
}

export const ProductChatCard: React.FC<ProductChatCardProps> = ({
  product,
  onAddToCart
}) => {
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  const isOutOfStock = product.is_out_of_stock || product.stock_quantity <= 0;
  const effectivePrice = product.discount_price && product.discount_price > 0 && product.discount_price < product.price
    ? product.discount_price
    : product.price;
  const hasDiscount = effectivePrice < product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - effectivePrice) / product.price) * 100)
    : 0;

  const handleAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (isOutOfStock || adding) return;
    setAdding(true);
    try {
      if (onAddToCart) {
        await onAddToCart(product, 1);
      }
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    } catch (err) {
      console.error('Failed to add to cart:', err);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-emerald-100 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col w-full max-w-[260px] flex-shrink-0 group">
      {/* Product Image Header */}
      <div className="relative w-full h-28 bg-gray-50 overflow-hidden flex items-center justify-center">
        <SafeImage
          src={product.image_url}
          alt={product.name}
          type="product"
          contextName={product.name}
          categoryContextName={product.category_name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {hasDiscount && (
          <div className="absolute top-1.5 left-1.5 bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs">
            {discountPercent}% OFF
          </div>
        )}
        <div className="absolute top-1.5 right-1.5">
          {isOutOfStock ? (
            <span className="bg-red-600/90 text-white text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5">
              <AlertCircle className="w-2.5 h-2.5" /> Out of stock
            </span>
          ) : (
            <span className="bg-emerald-600/90 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded backdrop-blur-xs">
              In Stock
            </span>
          )}
        </div>
      </div>

      {/* Card Content */}
      <div className="p-2.5 flex-1 flex flex-col justify-between">
        <div>
          {product.brand && (
            <p className="text-[10px] uppercase font-bold tracking-wider text-emerald-700 truncate">
              {product.brand}
            </p>
          )}
          <h4 className="text-xs font-bold text-gray-900 line-clamp-1 group-hover:text-emerald-700 transition-colors" title={product.name}>
            {product.name}
          </h4>
          {product.name_ta && (
            <p className="text-[11px] text-gray-500 font-medium line-clamp-1" title={product.name_ta}>
              {product.name_ta}
            </p>
          )}
        </div>

        {/* Pricing & Unit */}
        <div className="mt-2 pt-1.5 border-t border-gray-100 flex items-baseline justify-between">
          <div className="flex items-baseline gap-1">
            <span className="text-sm font-extrabold text-emerald-800">
              ₹{effectivePrice.toFixed(2)}
            </span>
            {hasDiscount && (
              <span className="text-[10px] text-gray-400 line-through">
                ₹{product.price.toFixed(2)}
              </span>
            )}
          </div>
          <span className="text-[10px] text-gray-500 font-medium">
            /{product.unit}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          <button
            onClick={handleAdd}
            disabled={isOutOfStock || adding}
            className={`flex items-center justify-center gap-1 text-[11px] font-bold py-1.5 px-2 rounded-lg transition-all cursor-pointer ${
              isOutOfStock
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : added
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs hover:shadow'
            }`}
          >
            {added ? (
              <>
                <Check className="w-3 h-3" />
                <span>Added</span>
              </>
            ) : adding ? (
              <span>Adding...</span>
            ) : (
              <>
                <ShoppingCart className="w-3 h-3" />
                <span>Add to Cart</span>
              </>
            )}
          </button>

          <Link
            to={`/product/${product.id}`}
            className="flex items-center justify-center gap-1 text-[11px] font-semibold text-gray-700 hover:text-emerald-700 bg-gray-50 hover:bg-emerald-50 border border-gray-200 hover:border-emerald-200 py-1.5 px-2 rounded-lg transition-all"
          >
            <ExternalLink className="w-3 h-3" />
            <span>View</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
