import React from 'react';
import { Search, Tag, Truck, Sparkles, ChefHat, Wallet, ShoppingBag } from 'lucide-react';

interface ChatQuickActionsProps {
  onSelect: (query: string) => void;
  customSuggestions?: string[];
  disabled?: boolean;
}

const CATEGORIZED_ACTIONS = [
  { label: 'Rice Price', icon: Tag, query: 'Rice price enna?' },
  { label: "Today's Offers", icon: Sparkles, query: "What are today's offers?" },
  { label: 'Sambar Recipe', icon: ChefHat, query: 'Sambar recipe eppadi seiyanum?' },
  { label: 'Under ₹100', icon: Wallet, query: 'Show products under 100 rupees' },
  { label: 'Compare Rice', icon: Search, query: 'Compare ponni and basmati' },
  { label: 'Track My Order', icon: Truck, query: 'My order status enna?' },
  { label: 'All Products', icon: ShoppingBag, query: 'Show available products' },
  { label: 'Delivery Areas', icon: Truck, query: 'Where do you deliver?' },
];

export const ChatQuickActions: React.FC<ChatQuickActionsProps> = ({
  onSelect,
  customSuggestions,
  disabled = false,
}) => {
  return (
    <div className="py-2 px-3 border-t border-emerald-100/60 bg-emerald-50/40">
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-emerald-600" />
          Quick Actions & Questions
        </p>
        <span className="text-[9px] text-gray-400 font-medium">Scroll for more →</span>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {customSuggestions && customSuggestions.length > 0 ? (
          customSuggestions.map((sug, idx) => (
            <button
              key={idx}
              disabled={disabled}
              onClick={() => onSelect(sug)}
              className="flex-shrink-0 text-xs bg-white hover:bg-emerald-600 hover:text-white text-emerald-900 font-medium px-2.5 py-1 rounded-full border border-emerald-200/80 shadow-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            >
              {sug}
            </button>
          ))
        ) : (
          CATEGORIZED_ACTIONS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={idx}
                disabled={disabled}
                onClick={() => onSelect(item.query)}
                className="flex-shrink-0 flex items-center gap-1 text-xs bg-white hover:bg-emerald-600 hover:text-white text-emerald-900 font-medium px-2.5 py-1 rounded-full border border-emerald-200/80 shadow-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 group"
              >
                <Icon className="w-3 h-3 text-emerald-600 group-hover:text-white" />
                <span>{item.label}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

// Export QuickSuggestions as alias for backwards compatibility
export const QuickSuggestions = ChatQuickActions;
