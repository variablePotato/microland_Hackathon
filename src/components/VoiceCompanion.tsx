import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Mic, MicOff, Volume2, VolumeX, X, Check, MessageCircleHeart, Send } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getAIResponse,
  buildDailyVoiceBriefing,
  executeConfirmedAssistantAction,
} from '@/features/ai-assistant/aiService';
import {
  startListening,
  stopListening,
  speakText,
  stopSpeaking,
  isSpeechRecognitionSupported,
} from '@/services/voice';
import type { ChatMessage, Profile, SupportedLanguage } from '@/types';

interface VoiceCompanionProps {
  onDataChanged?: () => void;
  targetPatient?: Profile | null;
}

export default function VoiceCompanion({ onDataChanged, targetPatient }: VoiceCompanionProps) {
  const { user, profile, selectedPatientId } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [textQuery, setTextQuery] = useState('');
  const [listenLang, setListenLang] = useState<'en-IN' | 'hi-IN'>('en-IN');
  const [replyLang, setReplyLang] = useState<SupportedLanguage>(
    profile?.preferred_language || 'en'
  );
  const [pendingAction, setPendingAction] = useState<ChatMessage['pendingConfirmation'] | null>(
    null
  );
  const [reply, setReply] = useState(
    'Tap the microphone and speak in English, Hindi, or Hinglish — e.g. "Aaj ka medicine schedule batao" or "Have I taken my morning medicine?"'
  );

  if (!user || !profile || location.pathname.endsWith('/voice')) return null;

  const activePatientId =
    profile.role === 'caregiver' ? selectedPatientId || targetPatient?.id || user.id : user.id;
  const activePatientName =
    profile.role === 'caregiver'
      ? targetPatient?.full_name || 'Patient'
      : profile.full_name || 'Friend';

  const speakReply = (text: string, lang: SupportedLanguage) => {
    setSpeaking(true);
    speakText(text, {
      language: lang,
      onEnd: () => setSpeaking(false),
    });
  };

  const ctx = {
    authUserId: user.id,
    role: profile.role,
    userName: profile.full_name,
    patientId: activePatientId,
    patientName: activePatientName,
    patientProfile: profile.role === 'patient' ? profile : targetPatient,
  };

  const handleVoiceCommand = async (spokenText: string) => {
    if (!spokenText.trim()) return;
    setThinking(true);
    setTranscript(spokenText);
    setPendingAction(null);
    try {
      const res = await getAIResponse(ctx, spokenText, []);
      setReply(res.message);
      setReplyLang(res.language);
      if (res.pendingConfirmation) {
        setPendingAction(res.pendingConfirmation);
      }
      speakReply(res.message, res.language);
      if (res.didMutateData) {
        onDataChanged?.();
      }
    } catch {
      const fallback = 'Sorry, I had trouble checking that right now. Please try again.';
      setReply(fallback);
      speakReply(fallback, 'en');
    } finally {
      setThinking(false);
    }
  };

  const handleConfirmPending = async () => {
    if (!pendingAction) return;
    setThinking(true);
    try {
      const res = await executeConfirmedAssistantAction(ctx, pendingAction, replyLang);
      setReply(res.message);
      setPendingAction(null);
      speakReply(res.message, res.language);
      if (res.didMutateData) {
        onDataChanged?.();
      }
    } finally {
      setThinking(false);
    }
  };

  const handleToggleMic = () => {
    if (listening) {
      stopListening();
      setListening(false);
      return;
    }

    stopSpeaking();
    setSpeaking(false);
    setTranscript('');
    const started = startListening({
      lang: listenLang,
      onInterim: (text) => setTranscript(text),
      onResult: (text) => {
        setListening(false);
        handleVoiceCommand(text);
      },
      onError: (err) => {
        setListening(false);
        setReply(err);
      },
      onEnd: () => setListening(false),
    });

    if (started) setListening(true);
  };

  const handleBriefing = async () => {
    setThinking(true);
    setPendingAction(null);
    try {
      const lang = listenLang === 'hi-IN' ? 'hi' : profile.preferred_language || 'en';
      const briefing = await buildDailyVoiceBriefing(
        activePatientId,
        activePatientName,
        lang,
        user.id,
        ctx.patientProfile
      );
      setReply(briefing);
      setReplyLang(lang);
      speakReply(briefing, lang);
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 right-4 md:right-6 z-50 flex flex-col items-end gap-3">
      {open && (
        <div className="w-[calc(100vw-2rem)] sm:w-96 max-h-[75vh] overflow-y-auto rounded-2xl bg-white dark:bg-stone-900 border-2 border-teal-700 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center">
                <MessageCircleHeart size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-stone-50 text-base">
                  Voice Medicine Helper
                </h3>
                <p className="text-xs text-slate-500 dark:text-stone-400">
                  English · हिन्दी · Hinglish
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                stopListening();
                stopSpeaking();
                setListening(false);
                setSpeaking(false);
                setOpen(false);
              }}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-stone-800 text-slate-500"
              aria-label="Close voice helper"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setListenLang('en-IN')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold border ${
                listenLang === 'en-IN'
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-slate-50 dark:bg-stone-800 text-slate-700 dark:text-stone-200 border-slate-200 dark:border-stone-700'
              }`}
            >
              English / Hinglish
            </button>
            <button
              type="button"
              onClick={() => setListenLang('hi-IN')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold border ${
                listenLang === 'hi-IN'
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-slate-50 dark:bg-stone-800 text-slate-700 dark:text-stone-200 border-slate-200 dark:border-stone-700'
              }`}
            >
              हिन्दी (Hindi)
            </button>
          </div>

          {transcript && (
            <div className="rounded-xl bg-teal-50 dark:bg-teal-900/30 px-3.5 py-2.5 text-sm text-teal-950 dark:text-teal-100 border border-teal-200 dark:border-teal-800">
              <span className="font-bold">You said:</span> "{transcript}"
            </div>
          )}

          <div className="rounded-xl bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 p-4 text-base leading-relaxed text-slate-900 dark:text-stone-100 max-h-48 overflow-y-auto whitespace-pre-line">
            {thinking ? 'Checking your records...' : reply}
          </div>

          {pendingAction && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 flex gap-2">
              <button
                onClick={handleConfirmPending}
                className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center justify-center gap-1.5"
              >
                <Check size={16} /> Confirm
              </button>
              <button
                onClick={() => setPendingAction(null)}
                className="py-2.5 px-3 rounded-xl bg-white dark:bg-stone-800 border border-slate-300 dark:border-stone-700 text-slate-700 dark:text-stone-200 text-sm font-bold"
              >
                Cancel
              </button>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={handleBriefing}
              disabled={thinking}
              className="flex-1 py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-stone-800 text-slate-800 dark:text-stone-100 text-sm font-bold"
            >
              Today's Update
            </button>
            <button
              onClick={() => {
                if (speaking) {
                  stopSpeaking();
                  setSpeaking(false);
                } else {
                  speakReply(reply, replyLang);
                }
              }}
              className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-stone-800 text-slate-800 dark:text-stone-100 text-sm font-bold flex items-center gap-1.5"
            >
              {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
              {speaking ? 'Stop' : 'Speak'}
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!textQuery.trim() || thinking) return;
              const q = textQuery.trim();
              setTextQuery('');
              handleVoiceCommand(q);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={textQuery}
              onChange={(e) => setTextQuery(e.target.value)}
              placeholder="Or type a question..."
              className="input-field flex-1 min-h-[44px] py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!textQuery.trim() || thinking}
              className="px-3.5 min-h-[44px] rounded-xl bg-slate-100 dark:bg-stone-800 text-slate-800 dark:text-stone-100 font-bold disabled:opacity-40 flex items-center justify-center"
              aria-label="Send question"
            >
              <Send size={18} />
            </button>
          </form>

          <button
            onClick={handleToggleMic}
            disabled={!isSpeechRecognitionSupported() || thinking}
            className={`w-full py-4 px-4 rounded-xl font-bold text-lg text-white flex items-center justify-center gap-2.5 touch-manipulation ${
              listening ? 'bg-rose-700 hover:bg-rose-800' : 'bg-teal-700 hover:bg-teal-800'
            } disabled:opacity-50`}
          >
            {listening ? <MicOff size={22} /> : <Mic size={22} />}
            {listening
              ? 'Listening... Tap to Stop'
              : isSpeechRecognitionSupported()
              ? 'Tap & Speak'
              : 'Mic Unavailable in This Browser'}
          </button>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        className="h-14 px-5 rounded-full bg-teal-700 hover:bg-teal-800 text-white font-bold shadow-lg flex items-center gap-2.5 border-2 border-white dark:border-stone-800"
        aria-label="Open Voice Assistant"
      >
        <Mic size={24} />
        <span className="text-base">Voice Help</span>
      </button>
    </div>
  );
}
