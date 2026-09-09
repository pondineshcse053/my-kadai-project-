import React, { useState, useEffect, useCallback } from 'react';
import { ChatbotButton } from './ChatbotButton';
import { ChatbotWindow } from './ChatbotWindow';
import { ChatMessageUI, ChatProductItem, Product } from '../../../types';
import { chatService } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { useCart } from '../../../context/CartContext';
import { useToast } from '../../common/Toast';
import { speakMessage, stopSpeaking } from './voiceUtils';

const STORAGE_KEY = 'sakthi_ai_chat_messages_v1';
const VOICE_PREF_KEY = 'sakthi_ai_voice_mode_v1';

const INITIAL_WELCOME_MESSAGE: ChatMessageUI = {
  id: 'welcome_1',
  sender: 'bot',
  text: "வணக்கம்! நான் Sakthi AI Assistant. உங்களுக்கு என்ன உதவி வேண்டும்?",
  timestamp: 'Just now',
  suggestions: [
    'Rice price enna?',
    "What are today's offers?",
    'Do you have milk?',
    'My order status enna?',
    'Delivery charge evlo?'
  ]
};

export const SakthiChatbot: React.FC = () => {
  const { user } = useAuth();
  const { addToCart, loadCart } = useCart();
  const { showToast } = useToast();

  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessageUI[]>(() => {
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignore parse errors
    }
    return [INITIAL_WELCOME_MESSAGE];
  });

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isVoiceMode, setIsVoiceMode] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(VOICE_PREF_KEY);
      return stored !== null ? stored === 'true' : true; // default ON for audio answer
    } catch {
      return true;
    }
  });
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  // Sync with session storage
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage quota
    }
  }, [messages]);

  // Reset unread count on open
  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
    }
  }, [isOpen]);

  const handleToggle = () => {
    setIsOpen((prev) => !prev);
  };

  const handleAddToCart = async (product: ChatProductItem, quantity: number = 1) => {
    try {
      // Map ChatProductItem to Product type for CartContext
      const prodForCart: Product = {
        id: product.id,
        name: product.name,
        name_ta: product.name_ta,
        brand: product.brand,
        price: product.price,
        discount_price: product.discount_price,
        stock_quantity: product.stock_quantity,
        unit: product.unit,
        category_id: 0,
        image_url: product.image_url,
        cost_price: 0,
        status: 'active',
        minimum_stock: 5,
        created_at: new Date().toISOString()
      };

      await addToCart(prodForCart, quantity);
      showToast(`Added ${quantity} ${product.unit} of ${product.name} to cart!`, 'success');
    } catch (err) {
      console.error('Failed to add to cart:', err);
      showToast('Failed to add item to cart', 'error');
    }
  };

  const handleSendMessage = useCallback(async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    setError(null);
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // 1. Append user message
    const userMsg: ChatMessageUI = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text,
      timestamp: nowTime
    };

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      // 2. Call backend chatbot API with conversation history context
      const historyPayload = messages.slice(-8).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      }));
      const res = await chatService.sendMessage(text, user?.id, historyPayload);

      // 3. Check for automatic cart action returned from backend
      if (res.actions && res.actions.length > 0) {
        for (const act of res.actions) {
          if (act.type === 'ADD_TO_CART' && act.product_id) {
            // Find product details
            const matchedProd = res.products.find((p) => p.id === act.product_id);
            if (matchedProd) {
              await handleAddToCart(matchedProd, act.quantity || 1);
            } else {
              // Reload cart from backend
              await loadCart();
            }
          }
        }
      }

      // 4. Append bot response
      const botMsg: ChatMessageUI = {
        id: `bot_${Date.now()}`,
        sender: 'bot',
        text: res.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        products: res.products,
        orders: res.orders,
        recipe: res.recipe,
        actions: res.actions,
        suggestions: res.suggestions
      };

      setMessages((prev) => [...prev, botMsg]);

      // Automatically speak the answer in audio if voice mode is enabled
      if (isVoiceMode && res.reply) {
        setSpeakingMessageId(botMsg.id);
        speakMessage(
          res.reply,
          () => setSpeakingMessageId(botMsg.id),
          () => setSpeakingMessageId(null)
        );
      }

      if (!isOpen) {
        setUnreadCount((c) => c + 1);
      }
    } catch (err: any) {
      console.error('Chatbot API error:', err);
      const friendlyError = err.response?.data?.detail || 'Unable to connect to Sakthi AI Assistant. Please check your network and try again.';
      setError(friendlyError);

      const errorMsg: ChatMessageUI = {
        id: `error_${Date.now()}`,
        sender: 'bot',
        text: 'மன்னிக்கவும்! AI சேவையுடன் இணைப்பதில் சிக்கல் ஏற்பட்டது. தயவுசெய்து மீண்டும் முயற்சிக்கவும் (Please check your connection and retry).',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isError: true
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  }, [loading, user, isOpen, loadCart, isVoiceMode]);

  const handleToggleVoiceMode = () => {
    setIsVoiceMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(VOICE_PREF_KEY, String(next));
      } catch {}
      if (!next) {
        stopSpeaking();
        setSpeakingMessageId(null);
      }
      showToast(
        next ? 'Voice answers enabled (பதில் ஆடியோ ஆன்)' : 'Voice answers muted (பதில் ஆடியோ ஆஃப்)',
        'info'
      );
      return next;
    });
  };

  const handleToggleSpeak = (id: string, text: string) => {
    if (speakingMessageId === id) {
      stopSpeaking();
      setSpeakingMessageId(null);
    } else {
      setSpeakingMessageId(id);
      speakMessage(
        text,
        () => setSpeakingMessageId(id),
        () => setSpeakingMessageId(null)
      );
    }
  };

  const handleClearChat = () => {
    stopSpeaking();
    setSpeakingMessageId(null);
    setMessages([INITIAL_WELCOME_MESSAGE]);
    setError(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    showToast('Chat history cleared', 'info');
  };

  const handleClose = () => {
    stopSpeaking();
    setSpeakingMessageId(null);
    setIsOpen(false);
  };

  const handleRetry = (text: string) => {
    handleSendMessage(text);
  };

  // Get dynamic suggestions from last bot message
  const lastBotMsg = [...messages].reverse().find((m) => m.sender === 'bot');
  const currentSuggestions = lastBotMsg?.suggestions || INITIAL_WELCOME_MESSAGE.suggestions;

  return (
    <>
      <ChatbotButton
        isOpen={isOpen}
        onToggle={handleToggle}
        unreadCount={unreadCount}
      />

      <ChatbotWindow
        isOpen={isOpen}
        onClose={handleClose}
        messages={messages}
        loading={loading}
        error={error}
        currentSuggestions={currentSuggestions}
        isVoiceMode={isVoiceMode}
        onToggleVoiceMode={handleToggleVoiceMode}
        speakingMessageId={speakingMessageId}
        onToggleSpeak={handleToggleSpeak}
        onSendMessage={handleSendMessage}
        onAddToCart={handleAddToCart}
        onClearChat={handleClearChat}
        onRetry={handleRetry}
      />
    </>
  );
};
