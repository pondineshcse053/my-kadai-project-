import React, { useState, useRef, useEffect } from 'react';
import { Send, Loader2, Mic, MicOff } from 'lucide-react';
import { createSpeechRecognizer, isSpeechRecognitionSupported } from './voiceUtils';

interface ChatInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  loading?: boolean;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  onSend,
  disabled = false,
  loading = false,
}) => {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognizerRef = useRef<any>(null);

  const speechSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    if (!disabled && !loading) {
      inputRef.current?.focus();
    }
  }, [disabled, loading]);

  const toggleListening = () => {
    if (isListening) {
      if (recognizerRef.current) {
        recognizerRef.current.stop();
        recognizerRef.current = null;
      }
      setIsListening(false);
      return;
    }

    try {
      const recognizer = createSpeechRecognizer(
        (transcript) => {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          setIsListening(false);
        },
        (err) => {
          console.error('Speech recognition error:', err);
          setIsListening(false);
        },
        () => {
          setIsListening(false);
        },
        'ta-IN'
      );

      if (recognizer) {
        recognizerRef.current = recognizer;
        recognizer.start();
        setIsListening(true);
      }
    } catch (e) {
      console.error('Failed to start speech recognition:', e);
      setIsListening(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isListening && recognizerRef.current) {
      recognizerRef.current.stop();
      setIsListening(false);
    }
    const trimmed = input.trim();
    if (!trimmed || disabled || loading) return;
    onSend(trimmed);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-3 bg-white border-t border-gray-100 flex items-center gap-2"
    >
      <input
        ref={inputRef}
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled || loading}
        placeholder={isListening ? "Listening... பேசுங்கள்..." : "Ask rice price, offers, track order in English or Tanglish..."}
        className={`flex-1 text-xs sm:text-sm text-gray-800 placeholder-gray-400 px-3.5 py-2.5 rounded-xl border outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed ${isListening
            ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-400/30 text-rose-900 placeholder-rose-400 animate-pulse'
            : 'bg-gray-50 hover:bg-gray-100/80 focus:bg-white border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
          }`}
      />

      {/* Voice Mic Button */}
      {speechSupported && (
        <button
          type="button"
          onClick={toggleListening}
          disabled={disabled || loading}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer flex-shrink-0 ${isListening
              ? 'bg-rose-600 text-white animate-pulse shadow-md shadow-rose-600/30'
              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}
          title={isListening ? "Listening... click to stop (பேசுகிறீர்கள்... நிறுத்த அழுத்தவும்)" : "Speak your question (குரல் மூலம் கேட்க அழுத்தவும்)"}
        >
          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-emerald-700" />}
        </button>
      )}

      {/* Send Button */}
      <button
        type="submit"
        disabled={!input.trim() || disabled || loading}
        className="w-10 h-10 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white flex items-center justify-center shadow-md hover:shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none flex-shrink-0 cursor-pointer"
        title="Send Message"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Send className="w-4 h-4" />
        )}
      </button>
    </form>
  );
};
