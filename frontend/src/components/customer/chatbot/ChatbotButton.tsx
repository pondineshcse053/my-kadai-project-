import React from 'react';
import { Bot, X, Sparkles } from 'lucide-react';

interface ChatbotButtonProps {
  isOpen: boolean;
  onToggle: () => void;
  unreadCount?: number;
}

export const ChatbotButton: React.FC<ChatbotButtonProps> = ({
  isOpen,
  onToggle,
  unreadCount = 0,
}) => {
  return (
    <div className="fixed bottom-20 md:bottom-6 right-6 z-40 flex items-center gap-2">
      {/* Mini Tooltip Prompt when closed */}
      {!isOpen && (
        <div 
          onClick={onToggle}
          className="hidden sm:flex items-center gap-1.5 bg-white/95 backdrop-blur-md text-emerald-900 border border-emerald-200/80 px-3 py-1.5 rounded-full shadow-lg text-xs font-bold cursor-pointer hover:bg-emerald-50 transition-all hover:scale-105 animate-fade-in"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
          <span>Ask Sakthi AI</span>
          <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-1.5 py-0.2 rounded-full">
            Online
          </span>
        </div>
      )}

      {/* Main Floating Button */}
      <button
        onClick={onToggle}
        aria-label={isOpen ? 'Close Sakthi AI Chat' : 'Open Sakthi AI Chat'}
        className="relative group w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-emerald-600 via-emerald-600 to-teal-500 text-white shadow-xl hover:shadow-2xl shadow-emerald-700/30 hover:shadow-emerald-700/50 flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer border-2 border-white/80 focus:outline-none focus:ring-4 focus:ring-emerald-500/30"
      >
        {/* Pulsating Wave Ring */}
        {!isOpen && (
          <span className="absolute -inset-1 rounded-full bg-emerald-500/30 animate-ping opacity-60 pointer-events-none" />
        )}

        {/* Icons */}
        <div className="relative z-10 transition-transform duration-300">
          {isOpen ? (
            <X className="w-6 h-6 animate-in spin-in-90 duration-200" />
          ) : (
            <div className="relative flex items-center justify-center">
              <Bot className="w-7 h-7" />
              <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-300 ring-2 ring-emerald-700 animate-pulse" />
            </div>
          )}
        </div>

        {/* Unread badge */}
        {!isOpen && unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-extrabold w-5 h-5 rounded-full flex items-center justify-center shadow-md border-2 border-white">
            {unreadCount}
          </span>
        )}
      </button>
    </div>
  );
};
