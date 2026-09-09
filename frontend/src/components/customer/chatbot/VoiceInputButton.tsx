import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { createSpeechRecognizer, isSpeechRecognitionSupported } from './voiceUtils';

interface VoiceInputButtonProps {
  onTranscript: (text: string) => void;
  disabled?: boolean;
  className?: string;
}

export const VoiceInputButton: React.FC<VoiceInputButtonProps> = ({
  onTranscript,
  disabled = false,
  className = '',
}) => {
  const [isListening, setIsListening] = useState(false);
  const [lang, setLang] = useState<'ta-IN' | 'en-IN'>('ta-IN');
  const recognizerRef = useRef<any>(null);

  const supported = isSpeechRecognitionSupported();

  useEffect(() => {
    return () => {
      if (recognizerRef.current) {
        try {
          recognizerRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  if (!supported) return null;

  const toggleListening = () => {
    if (disabled) return;

    if (isListening) {
      if (recognizerRef.current) {
        try {
          recognizerRef.current.stop();
        } catch (e) {
          console.error(e);
        }
        recognizerRef.current = null;
      }
      setIsListening(false);
      return;
    }

    try {
      const recognizer = createSpeechRecognizer(
        (transcript) => {
          if (transcript.trim()) {
            onTranscript(transcript.trim());
          }
          setIsListening(false);
        },
        (err) => {
          console.warn('Speech recognition status/error:', err);
          setIsListening(false);
        },
        () => {
          setIsListening(false);
        },
        lang
      );

      if (recognizer) {
        recognizerRef.current = recognizer;
        recognizer.start();
        setIsListening(true);
      }
    } catch (err) {
      console.error('Failed to start voice recognition:', err);
      setIsListening(false);
    }
  };

  const toggleLang = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLang((prev) => (prev === 'ta-IN' ? 'en-IN' : 'ta-IN'));
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <button
        type="button"
        onClick={toggleListening}
        disabled={disabled}
        className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer flex-shrink-0 ${
          isListening
            ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/40 ring-4 ring-rose-400/30 animate-pulse'
            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 active:scale-95'
        }`}
        title={
          isListening
            ? `Listening in ${lang === 'ta-IN' ? 'Tamil' : 'English'}... Click to stop`
            : `Voice Input (${lang === 'ta-IN' ? 'தமிழ்' : 'English'}) - Click to speak`
        }
        aria-label="Voice input"
      >
        {isListening ? (
          <div className="relative flex items-center justify-center">
            <MicOff className="w-4 h-4 text-white animate-bounce" />
            <span className="absolute -top-1 -right-1 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-300 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
            </span>
          </div>
        ) : (
          <Mic className="w-4 h-4 text-emerald-700" />
        )}
      </button>

      {/* Language Switch Pill (shown on hover or when listening) */}
      <button
        type="button"
        onClick={toggleLang}
        disabled={disabled || isListening}
        className={`absolute -top-3.5 -right-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full border shadow-xs transition-transform ${
          lang === 'ta-IN'
            ? 'bg-amber-100 text-amber-800 border-amber-300'
            : 'bg-blue-100 text-blue-800 border-blue-300'
        } ${isListening ? 'opacity-90' : 'hover:scale-105 opacity-80 hover:opacity-100'}`}
        title={`Click to switch to ${lang === 'ta-IN' ? 'English (en-IN)' : 'Tamil (ta-IN)'}`}
      >
        {lang === 'ta-IN' ? 'தமிழ்' : 'EN'}
      </button>
    </div>
  );
};
