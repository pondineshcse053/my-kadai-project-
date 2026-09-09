import React, { useState } from 'react';
import { ChefHat, Clock, Users, CheckCircle2, Circle, ShoppingBag, ChevronDown, ChevronUp, AlertCircle, Check } from 'lucide-react';
import { ChatRecipeItem, RecipeIngredientItem, ChatProductItem } from '../../../types';
import { SafeImage } from '../../common/SafeImage';

interface RecipeIngredientCardProps {
  recipe: ChatRecipeItem;
  onAddToCart?: (product: ChatProductItem, quantity: number) => Promise<void> | void;
  onAddMultipleToCart?: (items: { product: ChatProductItem; quantity: number }[]) => Promise<void>;
}

export const RecipeIngredientCard: React.FC<RecipeIngredientCardProps> = ({
  recipe,
  onAddToCart,
  onAddMultipleToCart,
}) => {
  // Initialize checked items: only available items default to checked
  const [checkedIndices, setCheckedIndices] = useState<Set<number>>(() => {
    const initial = new Set<number>();
    recipe.ingredients.forEach((item, idx) => {
      if (item.is_available) {
        initial.add(idx);
      }
    });
    return initial;
  });

  const [showInstructions, setShowInstructions] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [hasAdded, setHasAdded] = useState(false);

  const toggleItem = (idx: number) => {
    const item = recipe.ingredients[idx];
    if (!item.is_available) return;

    setCheckedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  // Calculate selected total price and count
  const selectedIngredients: RecipeIngredientItem[] = [];
  let selectedTotal = 0;

  recipe.ingredients.forEach((item, idx) => {
    if (checkedIndices.has(idx) && item.is_available) {
      selectedIngredients.push(item);
      if (item.price) {
        selectedTotal += item.price;
      }
    }
  });

  const handleConfirmAddAll = async () => {
    if (selectedIngredients.length === 0 || isAdding) return;
    setIsAdding(true);

    try {
      if (onAddMultipleToCart) {
        const itemsToAdd = selectedIngredients
          .filter((item) => item.product_id)
          .map((item) => ({
            product: {
              id: item.product_id!,
              name: item.product_name || item.name,
              price: item.price || 0,
              stock_quantity: 99,
              unit: item.unit || 'unit',
              image_url: item.image_url,
              is_out_of_stock: false,
            },
            quantity: 1,
          }));
        await onAddMultipleToCart(itemsToAdd);
      } else {
        for (const item of selectedIngredients) {
          if (item.product_id) {
            const prod: ChatProductItem = {
              id: item.product_id,
              name: item.product_name || item.name,
              price: item.price || 0,
              stock_quantity: 99,
              unit: item.unit || 'unit',
              image_url: item.image_url,
              is_out_of_stock: false,
            };
            if (onAddToCart) {
              await onAddToCart(prod, 1);
            }
          }
        }
      }
      setHasAdded(true);
      setShowConfirmDialog(false);
    } catch (err) {
      console.error('Failed to add recipe ingredients to cart:', err);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="my-2.5 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/50 border border-emerald-200/90 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all">
      {/* Header with Dish Name and Badges */}
      <div className="flex items-start justify-between gap-3 border-b border-emerald-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-600 flex items-center justify-center text-white shadow-xs">
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-gray-900 text-sm sm:text-base leading-tight">
              {recipe.recipe_name}
            </h4>
            {recipe.dish_name_tamil && (
              <p className="text-xs text-emerald-700 font-medium">
                {recipe.dish_name_tamil}
              </p>
            )}
          </div>
        </div>

        {/* Badges: Time & Servings */}
        <div className="flex flex-col items-end gap-1 text-[11px] text-gray-600">
          {recipe.prep_time && (
            <span className="inline-flex items-center gap-1 bg-white/90 px-2 py-0.5 rounded-md border border-gray-200">
              <Clock className="w-3 h-3 text-emerald-600" />
              {recipe.prep_time}
            </span>
          )}
          {recipe.servings && (
            <span className="inline-flex items-center gap-1 bg-white/90 px-2 py-0.5 rounded-md border border-gray-200">
              <Users className="w-3 h-3 text-emerald-600" />
              {recipe.servings}
            </span>
          )}
        </div>
      </div>

      {/* Ingredients List */}
      <div className="mt-3">
        <div className="flex items-center justify-between text-xs font-semibold text-gray-700 mb-2">
          <span>தேவையான மளிகைப் பொருட்கள் (Ingredients Checklist):</span>
          <span className="text-[11px] text-emerald-700">
            {selectedIngredients.length} of {recipe.ingredients.length} selected
          </span>
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {recipe.ingredients.map((item, idx) => {
            const isChecked = checkedIndices.has(idx);
            const isAvail = item.is_available;

            return (
              <div
                key={idx}
                onClick={() => isAvail && toggleItem(idx)}
                className={`flex items-center justify-between p-2 rounded-xl border text-xs transition-all ${
                  !isAvail
                    ? 'bg-gray-50/80 border-gray-200/60 opacity-60 cursor-not-allowed'
                    : isChecked
                    ? 'bg-white border-emerald-300 shadow-xs cursor-pointer hover:border-emerald-400'
                    : 'bg-white/60 border-gray-200 cursor-pointer hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {isAvail ? (
                    isChecked ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-gray-400 flex-shrink-0" />
                    )
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                  )}

                  {item.image_url && (
                    <div className="w-6 h-6 rounded-md overflow-hidden bg-gray-100 flex-shrink-0">
                      <SafeImage
                        src={item.image_url}
                        alt={item.name}
                        type="product"
                        contextName={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="truncate">
                    <span
                      className={`font-medium ${
                        isChecked && isAvail ? 'text-gray-900' : 'text-gray-600'
                      }`}
                    >
                      {item.name}
                    </span>
                    {item.quantity && (
                      <span className="text-gray-500 text-[11px] ml-1">
                        ({item.quantity})
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 ml-2 flex-shrink-0">
                  {isAvail ? (
                    <span className="font-bold text-emerald-700 text-xs">
                      ₹{item.price?.toFixed(0)}
                    </span>
                  ) : (
                    <span className="text-[10px] text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                      Out of stock
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Accordion: Cooking Instructions */}
      {recipe.instructions && recipe.instructions.length > 0 && (
        <div className="mt-3 border-t border-emerald-100/80 pt-2">
          <button
            type="button"
            onClick={() => setShowInstructions((prev) => !prev)}
            className="flex items-center justify-between w-full text-xs font-semibold text-emerald-800 hover:text-emerald-900 py-1 cursor-pointer"
          >
            <span>செய்முறை படிகள் (Cooking Instructions)</span>
            {showInstructions ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showInstructions && (
            <ol className="mt-2 space-y-1.5 text-xs text-gray-700 list-decimal list-inside bg-white/80 p-2.5 rounded-xl border border-emerald-100">
              {recipe.instructions.map((step, sIdx) => (
                <li key={sIdx} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {/* Total & Add All Action Button */}
      <div className="mt-3.5 pt-3 border-t border-emerald-100 flex items-center justify-between gap-2">
        <div>
          <span className="text-[11px] text-gray-500 block">தேர்ந்தெடுக்கப்பட்ட பொருட்கள்:</span>
          <span className="text-sm font-black text-gray-900">
            ₹{selectedTotal.toFixed(0)}{' '}
            <span className="text-[11px] font-normal text-gray-500">
              ({selectedIngredients.length} பொருட்கள்)
            </span>
          </span>
        </div>

        {hasAdded ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-100/90 px-3 py-2 rounded-xl">
            <Check className="w-4 h-4" /> Added to Cart!
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setShowConfirmDialog(true)}
            disabled={selectedIngredients.length === 0 || isAdding}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-sm hover:shadow transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer active:scale-95"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Add to Cart
          </button>
        )}
      </div>

      {/* Confirmation Dialog / Modal for Customer Safety */}
      {showConfirmDialog && (
        <div className="mt-3 p-3 bg-white rounded-xl border-2 border-emerald-500 shadow-md animate-in fade-in">
          <div className="flex items-start gap-2 text-xs text-gray-800 mb-2.5">
            <AlertCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-gray-900">
                கார்ட்டில் சேர்க்க உறுதிப்படுத்தவும் (Confirm Addition):
              </p>
              <p className="text-gray-600 text-[11px] mt-0.5">
                <strong>{recipe.recipe_name}</strong> செய்வதற்குத் தேவையான{' '}
                <strong>{selectedIngredients.length}</strong> பொருட்களை கார்ட்டில் சேர்க்கவா?
                (மொத்தம்: <strong>₹{selectedTotal.toFixed(0)}</strong>)
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setShowConfirmDialog(false)}
              disabled={isAdding}
              className="px-2.5 py-1 text-xs font-medium text-gray-600 hover:text-gray-900 rounded-lg hover:bg-gray-100 cursor-pointer"
            >
              Cancel (வேண்டாம்)
            </button>
            <button
              type="button"
              onClick={handleConfirmAddAll}
              disabled={isAdding}
              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-xs cursor-pointer flex items-center gap-1 active:scale-95"
            >
              {isAdding ? 'Adding...' : 'Yes, Add All (சேர்)'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
