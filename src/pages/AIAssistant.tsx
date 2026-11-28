import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getAIResponse, approveProposal, rejectProposal, getGeminiApiKey, setGeminiApiKey } from '@/features/ai-assistant/aiService';
import { speechService } from '@/services/speech';
import AIProposalCard from '@/components/AIProposalCard';
import type { ChatMessage } from '@/types';
import { Send, Bot, User, Sparkles, KeyRound, CheckCircle2, Mic, MicOff, Volume2 } from 'lucide-react';

export default function AIAssistant() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        "Hello! I'm your MediCare companion. I can look at your saved medicines, explain timings in simple terms, flag things to ask your doctor or pharmacist, and propose a daily reminder schedule for your approval.\n\nHow can I help you today?",
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasKey, setHasKey] = useState(() => Boolean(getGeminiApiKey()));
  const [showKeyForm, setShowKeyForm] = useState(() => !getGeminiApiKey());
  const [listening, setListening] = useState(false);

  const handleVoiceInput = () => {
    if (listening) return;
    setListening(true);
    speechService.listen(
      (transcript) => {
        setListening(false);
        setInput(transcript);
        handleSend(transcript);
      },
      () => {
        setListening(false);
      }
    );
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
    const text = textToSend || input;
    if (!text.trim() || !user) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    const updatedHistory = [...messages, userMsg];
    setMessages(updatedHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await getAIResponse(user.id, text, messages);
      const botMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: res.message,
        proposal: res.proposal,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      const errMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `Sorry, I couldn't reach Gemini right now: ${err?.message || 'Unknown error'}. Please verify your Gemini API key.`,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveProposal = async (proposalId: string) => {
    if (!user) return;
    const msg = messages.find((m) => m.proposal?.id === proposalId);
    if (msg && msg.proposal) {
      await approveProposal(user.id, msg.proposal);
      setMessages((prev) =>
        prev.map((m) =>
          m.proposal?.id === proposalId
            ? { ...m, proposal: { ...m.proposal, status: 'approved' } }
            : m
        )
      );
    }
  };

  const handleRejectProposal = async (proposalId: string) => {
    await rejectProposal(proposalId);
    setMessages((prev) =>
      prev.map((m) =>
        m.proposal?.id === proposalId
          ? { ...m, proposal: { ...m.proposal, status: 'rejected' } }
          : m
      )
    );
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Bot className="text-purple-600" /> MediCare Agentic AI
          </h1>
          <p className="text-sm text-gray-500">
            Powered by Gemini — reads your medicines, checks interactions, and asks for your approval before setting reminders.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowKeyForm((v) => !v)}
          className="self-start text-xs font-medium px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 flex items-center gap-1.5 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          {hasKey ? <CheckCircle2 size={14} className="text-green-500" /> : <KeyRound size={14} className="text-amber-500" />}
          {hasKey ? 'Gemini Key Active' : 'Add Gemini API Key'}
        </button>
      </div>

      {showKeyForm && (
        <form onSubmit={handleSaveKey} className="mb-3 p-3 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row gap-2">
          <input
            type="password"
            className="input-field flex-1 py-2 text-sm"
            placeholder="Paste your Gemini API key (AIza...)"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
          />
          <button type="submit" className="btn-primary py-2 px-4 text-sm">
            Save Key
          </button>
        </form>
      )}

      {/* Suggested Quick Prompts */}
      <div className="mb-3 flex flex-wrap gap-2">
        <button
          onClick={() => handleSend('I have BP + diabetes meds. Make a simple schedule + precautions.')}
          className="text-xs font-medium px-3.5 py-1.5 rounded-full bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-700 hover:bg-purple-100 flex items-center gap-1.5 transition-all"
        >
          <Sparkles size={14} /> Make a schedule + precautions
        </button>
        <button
          onClick={() => handleSend('Can you explain what my medicines are for and any food rules?')}
          className="text-xs font-medium px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700 hover:bg-blue-100 transition-all"
        >
          Explain my medicines & food rules
        </button>
      </div>

      {/* Chat scroll area */}
      <div className="flex-1 overflow-y-auto space-y-4 p-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div className={`p-2 rounded-xl text-white ${msg.role === 'user' ? 'bg-medicare' : 'bg-purple-600'}`}>
              {msg.role === 'user' ? <User size={18} /> : <Bot size={18} />}
            </div>

            <div
              className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-medicare/10 text-gray-900 dark:text-white'
                  : 'bg-gray-50 dark:bg-gray-700/50 text-gray-800 dark:text-gray-200'
              }`}
            >
              <div className="whitespace-pre-line">{msg.content}</div>

              {msg.role === 'assistant' && speechService.isSynthesisSupported() && (
                <button
                  type="button"
                  onClick={() => speechService.speak(msg.content)}
                  className="mt-2 inline-flex items-center gap-1 text-xs text-purple-600 dark:text-purple-400 hover:underline"
                  title="Read aloud"
                >
                  <Volume2 size={14} /> Read aloud
                </button>
              )}

              {msg.proposal && (
                <AIProposalCard
                  proposal={msg.proposal}
                  onApprove={handleApproveProposal}
                  onReject={handleRejectProposal}
                />
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-purple-600 text-white">
              <Bot size={18} />
            </div>
            <div className="bg-gray-50 dark:bg-gray-700/50 rounded-2xl px-4 py-3 flex items-center gap-2 text-xs text-gray-500">
              <div className="w-2 h-2 rounded-full bg-purple-500 animate-ping" />
              Thinking with your medication context...
            </div>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="mt-4 flex gap-2"
      >
        <input
          type="text"
          className="input-field flex-1"
          placeholder="Ask anything or tap the mic to speak..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        {speechService.isRecognitionSupported() && (
          <button
            type="button"
            onClick={handleVoiceInput}
            className={`px-4 rounded-xl border transition-all flex items-center justify-center ${
              listening
                ? 'bg-red-500 text-white border-red-500 animate-pulse'
                : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50'
            }`}
            title="Voice input"
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="btn-primary flex items-center gap-2 px-6"
        >
          <Send size={18} />
          Send
        </button>
      </form>
    </div>
  );
}
