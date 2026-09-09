import React from 'react';
import { Bot, User, RotateCcw, ShoppingBag, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { ChatMessageUI, ChatProductItem } from '../../../types';
import { ProductChatCard } from './ProductChatCard';
import { OrderStatusCard } from './OrderStatusCard';
import { RecipeIngredientCard } from './RecipeIngredientCard';
import { Link } from 'react-router-dom';

interface ChatMessageProps {
  message: ChatMessageUI;
  onAddToCart?: (product: ChatProductItem, quantity: number) => Promise<void> | void;
  onRetry?: (text: string) => void;
  onSuggestionClick?: (text: string) => void;
  isSpeaking?: boolean;
  onToggleSpeak?: (id: string, text: string) => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  onAddToCart,
  onRetry,
  onSuggestionClick,
  isSpeaking = false,
  onToggleSpeak,
}) => {
  const isBot = message.sender === 'bot';

  // Helper to render simple markdown formatting (**bold**, line breaks)
  const renderFormattedText = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, lIdx) => {
      const parts = line.split(/(\*\*.*?\*\*)/g);
      return (
        <React.Fragment key={lIdx}>
          {parts.map((part, pIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return (
                <strong key={pIdx} className="font-extrabold text-emerald-950">
                  {part.slice(2, -2)}
                </strong>
              );
            }
            return <span key={pIdx}>{part}</span>;
          })}
          {lIdx < lines.length - 1 && <br />}
        </React.Fragment>
      );
    });
  };

  return (
    <div className={`flex gap-2.5 my-3 animate-fade-in ${isBot ? 'items-start' : 'items-start flex-row-reverse'}`}>
      {/* Avatar */}
      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 shadow-xs text-xs font-bold ${
        isBot 
          ? 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-emerald-500/20' 
          : 'bg-slate-700 text-white'
      }`}>
        {isBot ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
      </div>

      {/* Bubble Container */}
      <div className={`flex flex-col max-w-[85%] ${isBot ? 'items-start' : 'items-end'}`}>
        <div className="flex items-center gap-1.5 mb-1 px-1">
          <span className="text-[10px] font-bold text-gray-500">
            {isBot ? 'Sakthi AI' : 'You'}
          </span>
          <span className="text-[9px] text-gray-400">
            {message.timestamp}
          </span>
          {isBot && onToggleSpeak && !message.isError && (
            <button
              onClick={() => onToggleSpeak(message.id, message.text)}
              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full transition-all cursor-pointer border ${
                isSpeaking
                  ? 'bg-emerald-600 text-white border-emerald-700 animate-pulse shadow-xs'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200/80 shadow-2xs'
              }`}
              title={isSpeaking ? 'Stop audio (ஆடியோவை நிறுத்து)' : 'Listen in audio (ஆடியோவில் கேட்க)'}
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="w-3 h-3" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3 h-3 text-emerald-600" />
                  <span>Listen / கேள்</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Message Bubble */}
        <div
          className={`px-3.5 py-2.5 rounded-2xl text-xs sm:text-[13px] leading-relaxed shadow-xs ${
            isBot
              ? message.isError
                ? 'bg-rose-50 border border-rose-200 text-rose-900 rounded-tl-xs'
                : 'bg-white border border-emerald-100/90 text-gray-800 rounded-tl-xs'
              : 'bg-emerald-600 text-white font-medium rounded-tr-xs shadow-emerald-600/10'
          }`}
        >
          {renderFormattedText(message.text)}

          {/* Retry Button on Error */}
          {message.isError && onRetry && (
            <div className="mt-2 pt-2 border-t border-rose-200/60 flex items-center gap-2">
              <button
                onClick={() => onRetry(message.text)}
                className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:text-rose-800 bg-white px-2.5 py-1 rounded-md border border-rose-300 shadow-2xs hover:bg-rose-50 cursor-pointer transition-all"
              >
                <RotateCcw className="w-3 h-3" /> Retry Message
              </button>
            </div>
          )}
        </div>

        {/* Action Buttons (e.g. Go to Cart, View Offers) */}
        {message.actions && message.actions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {message.actions.map((act, idx) => {
              if (act.type === 'ADD_TO_CART' || act.url === '/cart') {
                return (
                  <Link
                    key={idx}
                    to="/cart"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 rounded-lg shadow-sm transition-all"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{act.label || 'Go to Cart'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                );
              }
              if (act.url) {
                return (
                  <Link
                    key={idx}
                    to={act.url}
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg transition-all"
                  >
                    <span>{act.label || 'View'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                );
              }
              return null;
            })}
          </div>
        )}

        {/* Embedded Recipe Card */}
        {message.recipe && (
          <div className="w-full mt-2">
            <RecipeIngredientCard
              recipe={message.recipe}
              onAddToCart={onAddToCart}
            />
          </div>
        )}

        {/* Embedded Products Horizontal Carousel */}
        {message.products && message.products.length > 0 && (
          <div className="w-full mt-2.5">
            <div className="flex gap-2.5 overflow-x-auto pb-2 pt-1 no-scrollbar -mx-1 px-1">
              {message.products.map((prod) => (
                <ProductChatCard
                  key={prod.id}
                  product={prod}
                  onAddToCart={onAddToCart}
                />
              ))}
            </div>
          </div>
        )}

        {/* Embedded Order Tracking Cards */}
        {message.orders && message.orders.length > 0 && (
          <div className="w-full mt-2">
            {message.orders.map((ord) => (
              <OrderStatusCard key={ord.id} order={ord} />
            ))}
          </div>
        )}

        {/* Suggested Chips below bot response */}
        {isBot && message.suggestions && message.suggestions.length > 0 && onSuggestionClick && (
          <div className="flex flex-wrap gap-1 mt-2">
            {message.suggestions.map((sug, i) => (
              <button
                key={i}
                onClick={() => onSuggestionClick(sug)}
                className="text-[11px] bg-white hover:bg-emerald-50 text-emerald-800 font-semibold px-2.5 py-1 rounded-full border border-emerald-200 shadow-2xs transition-all cursor-pointer"
              >
                {sug}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
