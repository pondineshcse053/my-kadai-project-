import React from 'react';
import { Search, Tag, Truck, Sparkles, PhoneCall } from 'lucide-react';

interface QuickSuggestionsProps {
  onSelect: (query: string) => void;
  customSuggestions?: string[];
  disabled?: boolean;
}

const DEFAULT_SUGGESTIONS = [
  { label: 'Search Products', icon: Search, query: 'Show available products' },
  { label: 'Check Price', icon: Tag, query: 'Rice price enna?' },
  { label: "Today's Offers", icon: Sparkles, query: "What are today's offers?" },
  { label: 'Track My Order', icon: Truck, query: 'My order status enna?' },
  { label: 'Delivery Information', icon: Truck, query: 'Delivery charges and delivery areas' },
  { label: 'Contact Store', icon: PhoneCall, query: 'Store timings and contact details' },
];

export const QuickSuggestions: React.FC<QuickSuggestionsProps> = ({
  onSelect,
  customSuggestions,
  disabled = false,
}) => {
  return (
    <div className="py-2 px-3 border-t border-emerald-100/60 bg-emerald-50/40">
      <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider mb-1.5 flex items-center gap-1">
        <Sparkles className="w-3 h-3 text-emerald-600" />
        Quick Suggestions
      </p>
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {customSuggestions && customSuggestions.length > 0 ? (
          customSuggestions.map((sug, idx) => (
            <button
              key={idx}
              disabled={disabled}
              onClick={() => onSelect(sug)}
              className="flex-shrink-0 text-xs bg-white hover:bg-emerald-600 hover:text-white text-emerald-900 font-medium px-2.5 py-1 rounded-full border border-emerald-200/80 shadow-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {sug}
            </button>
          ))
        ) : (
          DEFAULT_SUGGESTIONS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={idx}
                disabled={disabled}
                onClick={() => onSelect(item.query)}
                className="flex-shrink-0 flex items-center gap-1 text-xs bg-white hover:bg-emerald-600 hover:text-white text-emerald-900 font-medium px-2.5 py-1 rounded-full border border-emerald-200/80 shadow-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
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
