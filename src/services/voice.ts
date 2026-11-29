// ============================================================
// MediCare Multilingual Voice Service
// Web: Web Speech API (TTS + STT)
// Native Mobile (Capacitor): Native Android/iOS TTS + STT plugins
// Supports English, Hindi (hi-IN), and Hinglish code-switching
// ============================================================
import { Capacitor } from '@capacitor/core';
import type { SupportedLanguage } from '@/types';

const HINGLISH_KEYWORDS = [
  'dawa', 'dawai', 'dawaiya', 'goli', 'subah', 'subha', 'shaam', 'sham', 'raat', 'dopahar',
  'aaj', 'kal', 'kab', 'kya', 'nahi', 'nahin', 'hai', 'hain', 'tha', 'thi', 'li', 'liya',
  'kha', 'khayi', 'khai', 'leni', 'lena', 'baaki', 'baki', 'meri', 'mere', 'mera', 'mujhe',
  'maine', 'batao', 'bataiye', 'yaad', 'dilana', 'aadhe', 'ghante', 'baad', 'kaun', 'kaunsi',
  'kitni', 'bachi', 'karwani', 'nayi', 'naya', 'wali', 'wala', 'kar', 'do', 'dena', 'pehle',
  'khane', 'khana', 'chhod', 'skip', 'mark', 'haan', 'ha',
];

export function detectLanguage(text: string): SupportedLanguage {
  if (/[\u0900-\u097F]/.test(text)) {
    return 'hi';
  }
  const tokens = text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  const hitCount = tokens.filter((t) => HINGLISH_KEYWORDS.includes(t)).length;
  if (hitCount >= 2 || (hitCount === 1 && tokens.length <= 5)) {
    return 'hinglish';
  }
  return 'en';
}

export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^[\s•\-*]+/gm, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ', ')
    .trim();
}

export function isSpeechSynthesisSupported(): boolean {
  if (Capacitor.isNativePlatform()) return true;
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isSpeechRecognitionSupported(): boolean {
  if (Capacitor.isNativePlatform()) return true;
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

let nativeSpeechToken = 0;

export function speakText(
  text: string,
  options?: {
    rate?: number;
    pitch?: number;
    language?: SupportedLanguage;
    onEnd?: () => void;
  }
): void {
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) {
    options?.onEnd?.();
    return;
  }

  const lang = options?.language || detectLanguage(cleaned);

  if (Capacitor.isNativePlatform()) {
    const token = ++nativeSpeechToken;
    const ttsLang = lang === 'hi' ? 'hi-IN' : lang === 'hinglish' ? 'en-IN' : 'en-US';
    (async () => {
      try {
        const { TextToSpeech } = await import('@capacitor-community/text-to-speech');
        await TextToSpeech.stop().catch(() => {});
        if (token !== nativeSpeechToken) return;
        await TextToSpeech.speak({
          text: cleaned,
          lang: ttsLang,
          rate: options?.rate ?? 0.9,
          pitch: options?.pitch ?? 1.0,
          volume: 1.0,
          category: 'ambient',
        });
      } catch (err) {
        console.warn('Native TTS unavailable:', err);
      } finally {
        if (token === nativeSpeechToken) {
          options?.onEnd?.();
        }
      }
    })();
    return;
  }

  if (!isSpeechSynthesisSupported()) {
    options?.onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.rate = options?.rate ?? 0.9; // Clear, unhurried pace for seniors
    utterance.pitch = options?.pitch ?? 1.0;

    const voices = window.speechSynthesis.getVoices();
    if (lang === 'hi') {
      utterance.lang = 'hi-IN';
      const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
      if (hiVoice) utterance.voice = hiVoice;
    } else if (lang === 'hinglish') {
      utterance.lang = 'en-IN';
      const inVoice =
        voices.find((v) => v.lang === 'en-IN') ||
        voices.find((v) => v.lang.startsWith('hi')) ||
        voices.find((v) => v.lang.startsWith('en'));
      if (inVoice) utterance.voice = inVoice;
    } else {
      utterance.lang = 'en-US';
      const preferred = voices.find(
        (v) =>
          v.lang.startsWith('en') &&
          (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha'))
      );
      if (preferred) utterance.voice = preferred;
    }

    if (options?.onEnd) {
      utterance.onend = options.onEnd;
      utterance.onerror = options.onEnd;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    options?.onEnd?.();
  }
}

export function stopSpeaking(): void {
  if (Capacitor.isNativePlatform()) {
    nativeSpeechToken++;
    import('@capacitor-community/text-to-speech')
      .then(({ TextToSpeech }) => TextToSpeech.stop().catch(() => {}))
      .catch(() => {});
    return;
  }
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

let activeRecognition: any = null;
let nativeListeningSession = 0;
let nativeStoppedByUser = false;

export function startListening(callbacks: {
  lang?: 'en-IN' | 'hi-IN' | 'en-US';
  onResult: (transcript: string) => void;
  onInterim?: (transcript: string) => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
}): boolean {
  if (Capacitor.isNativePlatform()) {
    stopListening();
    const sessionId = ++nativeListeningSession;
    nativeStoppedByUser = false;

    (async () => {
      try {
        const { SpeechRecognition } = await import('@capacitor-community/speech-recognition');
        const avail = await SpeechRecognition.available();
        if (sessionId !== nativeListeningSession) return;
        if (!avail.available) {
          callbacks.onError?.(
            'Speech recognition service is unavailable on this device. Please type your question.'
          );
          callbacks.onEnd?.();
          return;
        }

        const perms = await SpeechRecognition.checkPermissions();
        if (perms.speechRecognition !== 'granted') {
          const req = await SpeechRecognition.requestPermissions();
          if (req.speechRecognition !== 'granted') {
            callbacks.onError?.('Microphone permission was denied. Please allow microphone access.');
            callbacks.onEnd?.();
            return;
          }
        }
        if (sessionId !== nativeListeningSession) return;

        const result = await SpeechRecognition.start({
          language: callbacks.lang || 'en-IN',
          maxResults: 1,
          partialResults: false,
          popup: false,
        });
        if (sessionId !== nativeListeningSession) return;

        const transcript = result.matches?.[0]?.trim();
        if (transcript) {
          callbacks.onResult(transcript);
        } else if (!nativeStoppedByUser) {
          callbacks.onError?.('I did not hear anything. Please tap the mic and speak clearly.');
        }
        callbacks.onEnd?.();
      } catch (err: any) {
        if (sessionId !== nativeListeningSession) return;
        const rawMsg = String(err?.message || err || '');
        if (!nativeStoppedByUser) {
          const lower = rawMsg.toLowerCase();
          const friendly = lower.includes('permission')
            ? 'Microphone permission was denied. Please allow microphone access.'
            : lower.includes('no match') || lower.includes('no speech')
            ? 'I did not hear anything. Please tap the mic and speak clearly.'
            : lower.includes('not available')
            ? 'Speech recognition service is unavailable on this device. Please type your question.'
            : `Voice error: ${rawMsg || 'Could not listen right now.'}`;
          callbacks.onError?.(friendly);
        }
        callbacks.onEnd?.();
      }
    })();

    return true;
  }

  if (!isSpeechRecognitionSupported()) {
    callbacks.onError?.('Voice recognition is not supported in this browser. Try Chrome or Edge.');
    return false;
  }

  stopListening();

  const SpeechRecognition =
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const recognition = new SpeechRecognition();
  recognition.lang = callbacks.lang || 'en-IN';
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  let finalTranscript = '';

  recognition.onresult = (event: any) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += piece + ' ';
      } else {
        interim += piece;
      }
    }
    if (interim && callbacks.onInterim) {
      callbacks.onInterim((finalTranscript + interim).trim());
    }
    if (finalTranscript.trim()) {
      callbacks.onResult(finalTranscript.trim());
      finalTranscript = '';
    }
  };

  recognition.onerror = (event: any) => {
    const msg =
      event.error === 'not-allowed'
        ? 'Microphone permission was denied. Please allow microphone access.'
        : event.error === 'no-speech'
        ? 'I did not hear anything. Please tap the mic and speak clearly.'
        : `Voice error: ${event.error}`;
    callbacks.onError?.(msg);
  };

  recognition.onend = () => {
    activeRecognition = null;
    callbacks.onEnd?.();
  };

  activeRecognition = recognition;
  try {
    recognition.start();
    return true;
  } catch {
    activeRecognition = null;
    callbacks.onError?.('Could not start microphone.');
    return false;
  }
}

export function stopListening(): void {
  if (Capacitor.isNativePlatform()) {
    nativeStoppedByUser = true;
    nativeListeningSession++;
    import('@capacitor-community/speech-recognition')
      .then(({ SpeechRecognition }) => SpeechRecognition.stop().catch(() => {}))
      .catch(() => {});
    return;
  }
  if (activeRecognition) {
    try {
      activeRecognition.stop();
    } catch {}
    activeRecognition = null;
  }
}
