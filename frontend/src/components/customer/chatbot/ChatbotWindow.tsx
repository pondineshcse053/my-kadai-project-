import React, { useRef, useEffect } from 'react';
import { 
  Bot, X, Trash2, Sparkles, Store, RefreshCw, AlertTriangle, Volume2, VolumeX
} from 'lucide-react';
import { ChatMessageUI, ChatProductItem } from '../../../types';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { QuickSuggestions } from './QuickSuggestions';
import { TypingIndicator } from './TypingIndicator';

interface ChatbotWindowProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessageUI[];
  loading: boolean;
  error: string | null;
  currentSuggestions?: string[];
  isVoiceMode: boolean;
  onToggleVoiceMode: () => void;
  speakingMessageId: string | null;
  onToggleSpeak: (id: string, text: string) => void;
  onSendMessage: (text: string) => Promise<void>;
  onAddToCart?: (product: ChatProductItem, quantity: number) => Promise<void> | void;
  onClearChat: () => void;
  onRetry: (text: string) => void;
}

export const ChatbotWindow: React.FC<ChatbotWindowProps> = ({
  isOpen,
  onClose,
  messages,
  loading,
  error,
  currentSuggestions,
  isVoiceMode,
  onToggleVoiceMode,
  speakingMessageId,
  onToggleSpeak,
  onSendMessage,
  onAddToCart,
  onClearChat,
  onRetry,
}) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, loading, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-24 md:bottom-22 right-3 sm:right-6 z-50 w-[calc(100vw-24px)] sm:w-[410px] h-[560px] max-h-[82vh] bg-white rounded-2xl shadow-2xl border border-emerald-100/80 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 text-white p-3.5 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-xs">
              <Bot className="w-5 h-5 text-emerald-100" />
            </div>
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-emerald-800 animate-pulse" />
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold tracking-tight">Sakthi AI Assistant</h3>
              <span className="text-[9px] bg-white/20 text-white font-medium px-1.5 py-0.2 rounded-full">
                AI Store Bot
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/90 flex items-center gap-1">
              <Store className="w-3 h-3" /> Nellai Sri Sakthi Store • Online
            </p>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleVoiceMode}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer border ${
              isVoiceMode
                ? 'bg-white text-emerald-800 border-white shadow-xs'
                : 'bg-white/10 hover:bg-white/20 text-emerald-100 border-white/20'
            }`}
            title={isVoiceMode ? 'Voice answer is ON (பதில் ஆடியோவில் பேசப்படும்)' : 'Voice answer is OFF (பதில் ஆடியோவை ஆன் செய்ய அழுத்தவும்)'}
          >
            {isVoiceMode ? <Volume2 className="w-3.5 h-3.5 text-emerald-700" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden xs:inline">{isVoiceMode ? 'Voice ON' : 'Voice OFF'}</span>
          </button>

          <button
            onClick={onClearChat}
            className="w-8 h-8 rounded-lg hover:bg-white/15 text-emerald-100 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title="Clear Chat Conversation"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-white/15 text-emerald-100 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title="Close Chat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Messages Viewport */}
      <div className="flex-1 p-3.5 overflow-y-auto bg-slate-50/60 flex flex-col">
        {messages.length === 0 ? (
          <div className="my-auto text-center p-6 text-gray-500 flex flex-col items-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3 shadow-inner">
              <Sparkles className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-gray-800 mb-1">
              வணக்கம்! Welcome to Sakthi AI
            </h4>
            <p className="text-xs text-gray-500 max-w-[260px] mb-4">
              Ask me about rice prices, snacks, today's offers, or track your live order in English or Tanglish!
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <ChatMessage
              key={msg.id}
              message={msg}
              onAddToCart={onAddToCart}
              onRetry={onRetry}
              onSuggestionClick={onSendMessage}
              isSpeaking={speakingMessageId === msg.id}
              onToggleSpeak={onToggleSpeak}
            />
          ))
        )}

        {/* Typing indicator */}
        {loading && <TypingIndicator />}

        {/* Friendly Error Banner */}
        {error && (
          <div className="my-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between shadow-xs animate-shake">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => onRetry(messages[messages.length - 1]?.text || 'help')}
              className="ml-2 font-bold underline hover:text-rose-900 cursor-pointer flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Retry
            </button>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick suggestions strip */}
      <QuickSuggestions
        onSelect={onSendMessage}
        customSuggestions={currentSuggestions}
        disabled={loading}
      />

      {/* Input Form */}
      <ChatInput
        onSend={onSendMessage}
        disabled={loading}
        loading={loading}
      />
    </div>
  );
};
