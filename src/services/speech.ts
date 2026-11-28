// Voice Input (Speech-to-Text) & Read-Aloud (Text-to-Speech) service
// Uses Web Speech API (supported in Android WebView & modern browsers)

export const speechService = {
  isRecognitionSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  },

  isSynthesisSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return 'speechSynthesis' in window;
  },

  listen(
    onResult: (transcript: string) => void,
    onError?: (err: string) => void,
    lang: string = 'en-IN'
  ): () => void {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      onError?.('Voice input is not supported on this device.');
      return () => {};
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
      const text = event.results?.[0]?.[0]?.transcript || '';
      if (text) onResult(text);
    };

    recognition.onerror = (event: any) => {
      onError?.(event.error || 'Voice recognition error');
    };

    recognition.start();
    return () => {
      try {
        recognition.stop();
      } catch {}
    };
  },

  speak(text: string): void {
    if (!this.isSynthesisSupported()) return;
    try {
      window.speechSynthesis.cancel();
      const clean = text.replace(/\*\*/g, '').replace(/[*_`#]/g, '');
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 0.92; // Slightly slower for elderly clarity
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch {}
  },

  stopSpeaking(): void {
    if (!this.isSynthesisSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {}
  },
};
