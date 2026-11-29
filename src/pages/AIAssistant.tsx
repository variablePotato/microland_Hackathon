import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getAIResponse,
  executeConfirmedAssistantAction,
  getGeminiApiKey,
  setGeminiApiKey,
  buildDailyVoiceBriefing,
} from '@/features/ai-assistant/aiService';
import {
  startListening,
  stopListening,
  speakText,
  stopSpeaking,
  isSpeechRecognitionSupported,
} from '@/services/voice';
import { caregiverService } from '@/features/caregiver/caregiverService';
import type { ChatMessage, Profile, SupportedLanguage } from '@/types';
import {
  Send,
  Bot,
  User,
  KeyRound,
  CheckCircle2,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Check,
  X,
} from 'lucide-react';

export default function AIAssistant() {
  const { user, profile, selectedPatientId } = useAuth();
  const [targetPatient, setTargetPatient] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Namaste! I am your MediCare Voice Assistant. Speak or type in English, Hindi, or Hinglish.\n\nTry:\n• "What medicines do I need to take today?"\n• "Maine subah ki dawa le li hai kya?"\n• "Remind me after 30 minutes"\n• "I need to add a new medicine"',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasKey, setHasKey] = useState(() => Boolean(getGeminiApiKey()));
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [listening, setListening] = useState(false);
  const [listenLang, setListenLang] = useState<'en-IN' | 'hi-IN'>('en-IN');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user || profile?.role !== 'caregiver' || !selectedPatientId) {
      setTargetPatient(null);
      return;
    }
    caregiverService.getConnectedPatients(user.id).then((links) => {
      const match = links.find((l) => l.patient_id === selectedPatientId);
      setTargetPatient(match?.patient || null);
    });
  }, [user, profile?.role, selectedPatientId]);

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, []);

  if (!user || !profile) return null;

  const activePatientId =
    profile.role === 'caregiver' ? selectedPatientId || user.id : user.id;
  const activePatientName =
    profile.role === 'caregiver'
      ? targetPatient?.full_name || 'Selected Patient'
      : profile.full_name || 'Friend';

  const ctx = {
    authUserId: user.id,
    role: profile.role,
    userName: profile.full_name,
    patientId: activePatientId,
    patientName: activePatientName,
    patientProfile: profile.role === 'patient' ? profile : targetPatient,
  };

  const speakMessage = (id: string, text: string, language?: SupportedLanguage) => {
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(id);
    speakText(text, {
      language,
      onEnd: () => setSpeakingId(null),
    });
  };

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    setGeminiApiKey(apiKeyInput.trim());
    setHasKey(true);
    setShowKeyForm(false);
    setApiKeyInput('');
  };

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await getAIResponse(ctx, text, messages);
      const botId = crypto.randomUUID();
      const botMsg: ChatMessage = {
        id: botId,
        role: 'assistant',
        content: res.message,
        language: res.language,
        toolUsed: res.toolUsed,
        pendingConfirmation: res.pendingConfirmation,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
      if (autoSpeak) {
        speakMessage(botId, res.message, res.language);
      }
      if (res.didMutateData) {
        window.dispatchEvent(new CustomEvent('medicare:data-updated'));
      }
    } catch {
      const botId = crypto.randomUUID();
      setMessages((prev) => [
        ...prev,
        {
          id: botId,
          role: 'assistant',
          content: 'I could not complete that right now. You can still update your medicines manually.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmMessageAction = async (
    msgId: string,
    pending: NonNullable<ChatMessage['pendingConfirmation']>,
    lang: SupportedLanguage = 'en'
  ) => {
    setLoading(true);
    try {
      const res = await executeConfirmedAssistantAction(ctx, pending, lang);
      const botId = crypto.randomUUID();
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, pendingConfirmation: undefined } : m)),
        {
          id: botId,
          role: 'assistant',
          content: res.message,
          language: res.language,
          toolUsed: res.toolUsed,
          timestamp: new Date().toISOString(),
        },
      ]);
      if (autoSpeak) speakMessage(botId, res.message, res.language);
      if (res.didMutateData) {
        window.dispatchEvent(new CustomEvent('medicare:data-updated'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVoiceInput = () => {
    if (listening) {
      stopListening();
      setListening(false);
      return;
    }
    stopSpeaking();
    setSpeakingId(null);

    const started = startListening({
      lang: listenLang,
      onInterim: (t) => setInput(t),
      onResult: (t) => {
        setListening(false);
        setInput('');
        handleSend(t);
      },
      onError: (err) => {
        setListening(false);
        setMessages((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: 'assistant', content: err, timestamp: new Date().toISOString() },
        ]);
      },
      onEnd: () => setListening(false),
    });
    if (started) setListening(true);
  };

  const handleBriefing = async () => {
    const lang = listenLang === 'hi-IN' ? 'hi' : profile.preferred_language || 'en';
    const text = await buildDailyVoiceBriefing(
      activePatientId,
      activePatientName,
      lang,
      user.id,
      ctx.patientProfile
    );
    const botId = crypto.randomUUID();
    setMessages((prev) => [
      ...prev,
      { id: botId, role: 'assistant', content: text, language: lang, timestamp: new Date().toISOString() },
    ]);
    if (autoSpeak) speakMessage(botId, text, lang);
  };

  const samplePrompts =
    profile.role === 'caregiver'
      ? [
          "What is today's medicine schedule?",
          'Check patient adherence',
          'Check medicine inventory & refills',
          'Who is connected?',
        ]
      : [
          'What medicines do I need to take today?',
          'Maine subah ki dawa le li hai kya?',
          'Kaunsi medicine abhi leni baaki hai?',
          'Mujhe aadhe ghante baad yaad dilana',
          'Mere caregiver kaun hain?',
        ];

  return (
    <div className="flex flex-col h-[calc(100dvh-13.5rem)] md:h-[calc(100vh-9.5rem)] min-h-[420px] max-w-4xl mx-auto space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Bot className="text-teal-700" /> Voice & Medicine Assistant
          </h1>
          <p className="text-sm text-slate-600 dark:text-stone-400">
            English · हिन्दी · Hinglish {profile.role === 'caregiver' ? `· Patient: ${activePatientName}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-xl border border-slate-200 dark:border-stone-700 overflow-hidden">
            <button
              type="button"
              onClick={() => setListenLang('en-IN')}
              className={`px-3 py-1.5 text-xs font-bold ${
                listenLang === 'en-IN' ? 'bg-teal-700 text-white' : 'bg-white dark:bg-stone-900'
              }`}
            >
              EN / Hinglish
            </button>
            <button
              type="button"
              onClick={() => setListenLang('hi-IN')}
              className={`px-3 py-1.5 text-xs font-bold ${
                listenLang === 'hi-IN' ? 'bg-teal-700 text-white' : 'bg-white dark:bg-stone-900'
              }`}
            >
              हिन्दी
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) {
                stopSpeaking();
                setSpeakingId(null);
              }
            }}
            className="btn-secondary py-1.5 px-3 min-h-[36px] text-xs flex items-center gap-1.5"
          >
            {autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}
            {autoSpeak ? 'Speak On' : 'Muted'}
          </button>

          <button
            type="button"
            onClick={() => setShowKeyForm((v) => !v)}
            className="btn-secondary py-1.5 px-3 min-h-[36px] text-xs flex items-center gap-1.5"
          >
            {hasKey ? (
              <CheckCircle2 size={14} className="text-emerald-600" />
            ) : (
              <KeyRound size={14} className="text-amber-600" />
            )}
            {hasKey ? 'Gemini Ready' : 'Set Gemini Key'}
          </button>
        </div>
      </div>

      {showKeyForm && (
        <form onSubmit={handleSaveKey} className="card p-3 flex flex-col sm:flex-row gap-2">
          <input
            type="password"
            className="input-field flex-1"
            placeholder="Paste Gemini API key (AIza...)"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
          />
          <button type="submit" className="btn-primary">
            Save Key
          </button>
        </form>
      )}

      {/* Big Accessible Voice Action Bar */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={handleBriefing}
          className="px-4 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200 border border-teal-300 dark:border-teal-800 text-sm font-bold flex items-center gap-1.5"
        >
          <Volume2 size={16} /> Hear Today's Update
        </button>
        {samplePrompts.map((p) => (
          <button
            key={p}
            onClick={() => handleSend(p)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-700 text-slate-800 dark:text-stone-200 text-sm font-semibold hover:border-teal-600"
          >
            "{p}"
          </button>
        ))}
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 p-4 rounded-2xl bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-800">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div
              className={`p-2.5 rounded-xl text-white shrink-0 ${
                msg.role === 'user' ? 'bg-teal-700' : 'bg-slate-700'
              }`}
            >
              {msg.role === 'user' ? <User size={20} /> : <Bot size={20} />}
            </div>

            <div
              className={`max-w-[85%] rounded-2xl p-4 text-base leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-teal-50 dark:bg-teal-950/40 text-slate-900 dark:text-stone-100 border border-teal-200 dark:border-teal-800'
                  : 'bg-slate-50 dark:bg-stone-800 text-slate-900 dark:text-stone-100 border border-slate-200 dark:border-stone-700'
              }`}
            >
              <div className="whitespace-pre-line">{msg.content}</div>

              {msg.pendingConfirmation && (
                <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      handleConfirmMessageAction(msg.id, msg.pendingConfirmation!, msg.language)
                    }
                    className="btn-success py-2 px-4 min-h-[42px] text-sm flex items-center gap-1.5"
                  >
                    <Check size={16} /> Confirm Action
                  </button>
                  <button
                    onClick={() =>
                      setMessages((prev) =>
                        prev.map((m) =>
                          m.id === msg.id ? { ...m, pendingConfirmation: undefined } : m
                        )
                      )
                    }
                    className="btn-secondary py-2 px-4 min-h-[42px] text-sm flex items-center gap-1.5"
                  >
                    <X size={16} /> Cancel
                  </button>
                </div>
              )}

              {msg.role === 'assistant' && (
                <button
                  type="button"
                  onClick={() => speakMessage(msg.id, msg.content, msg.language)}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-teal-700 dark:text-teal-300 hover:underline"
                >
                  {speakingId === msg.id ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  {speakingId === msg.id ? 'Stop Reading' : 'Read Aloud'}
                </button>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-sm font-bold text-slate-500 px-2">Checking your records...</div>
        )}
      </div>

      {/* Large Microphone & Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex gap-2.5 items-center"
      >
        <button
          type="button"
          onClick={handleVoiceInput}
          disabled={!isSpeechRecognitionSupported() || loading}
          className={`min-h-[54px] px-5 rounded-2xl font-extrabold text-base flex items-center gap-2 ${
            listening
              ? 'bg-rose-700 hover:bg-rose-800 text-white'
              : 'bg-teal-700 hover:bg-teal-800 text-white'
          } disabled:opacity-40`}
        >
          {listening ? <MicOff size={22} /> : <Mic size={22} />}
          <span>{listening ? 'Listening...' : 'Speak'}</span>
        </button>

        <input
          type="text"
          className="input-field flex-1 min-h-[54px]"
          placeholder="Speak or type in English, Hindi, or Hinglish..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />

        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="btn-secondary min-h-[54px] px-5 flex items-center gap-2"
        >
          <Send size={20} />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
