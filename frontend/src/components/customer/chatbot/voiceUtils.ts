// Voice & Audio Speech Synthesis and Recognition for Sakthi AI Chatbot

export const isSpeechSynthesisSupported = (): boolean => {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
};

export const isSpeechRecognitionSupported = (): boolean => {
  return typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);
};

export const cleanTextForSpeech = (text: string): string => {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1') // remove bold asterisks
    .replace(/[*_~`#]/g, '') // remove markdown symbols
    .replace(/•/g, '') // remove bullet points
    .replace(/https?:\/\/\S+/g, '') // remove links
    .replace(/₹\s*([0-9.]+)/g, 'ரூபாய் $1 ') // pronounce rupee
    .replace(/\n+/g, '. ') // convert line breaks to pauses
    .trim();
};

export const speakMessage = (
  text: string,
  onStart?: () => void,
  onEnd?: () => void
): SpeechSynthesisUtterance | null => {
  if (!isSpeechSynthesisSupported()) {
    return null;
  }

  // Cancel any previous speech
  window.speechSynthesis.cancel();

  const clean = cleanTextForSpeech(text);
  if (!clean) return null;

  const utterance = new SpeechSynthesisUtterance(clean);

  // Check if text has Tamil characters
  const hasTamil = /[\u0B80-\u0BFF]/.test(clean);
  const voices = window.speechSynthesis.getVoices();

  if (hasTamil) {
    const tamilVoice = voices.find(
      (v) => v.lang === 'ta-IN' || v.lang.startsWith('ta') || v.name.toLowerCase().includes('tamil')
    );
    if (tamilVoice) {
      utterance.voice = tamilVoice;
      utterance.lang = 'ta-IN';
    } else {
      const inVoice = voices.find((v) => v.lang === 'en-IN');
      if (inVoice) utterance.voice = inVoice;
    }
    utterance.rate = 0.95;
  } else {
    const inVoice = voices.find((v) => v.lang === 'en-IN' || v.name.toLowerCase().includes('india'));
    if (inVoice) {
      utterance.voice = inVoice;
      utterance.lang = 'en-IN';
    }
    utterance.rate = 1.0;
  }

  utterance.pitch = 1.0;

  if (onStart) utterance.onstart = onStart;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }

  window.speechSynthesis.speak(utterance);
  return utterance;
};

export const stopSpeaking = () => {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
};

export const createSpeechRecognizer = (
  onResult: (transcript: string) => void,
  onError: (err: any) => void,
  onEnd: () => void,
  lang: string = 'ta-IN'
) => {
  if (!isSpeechRecognitionSupported()) return null;
  const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = lang;
  recognition.onresult = (event: any) => {
    if (event.results && event.results[0] && event.results[0][0]) {
      const text = event.results[0][0].transcript;
      onResult(text);
    }
  };
  recognition.onerror = onError;
  recognition.onend = onEnd;
  return recognition;
};
