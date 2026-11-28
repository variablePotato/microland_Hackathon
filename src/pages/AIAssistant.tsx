import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getAIResponse, approveProposal, rejectProposal } from '@/features/ai-assistant/aiService';
import { isSupabaseConfigured } from '@/services/supabase';
import { useConnectivity } from '@/hooks/useConnectivity';
import AIProposalCard from '@/components/AIProposalCard';
import type { ChatMessage } from '@/types';
import { Send, Bot, User, Sparkles, ShieldCheck, WifiOff } from 'lucide-react';

interface ExtendedChatMessage extends ChatMessage {
  source?: 'live_ai' | 'offline_fallback';
  fallbackReason?: string;
}

export default function AIAssistant() {
  const { user, isDemoMode } = useAuth();
  const { isOnline } = useConnectivity();
  const [messages, setMessages] = useState<ExtendedChatMessage[]>([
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
  const [processingProposalId, setProcessingProposalId] = useState<string | null>(null);

  const cloudAiReady = isSupabaseConfigured && isOnline && !isDemoMode;

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || input;
    if (!text.trim() || !user || loading) return;

    const userMsg: ExtendedChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await getAIResponse(user.id, text, messages);
      const botMsg: ExtendedChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: res.message,
        proposal: res.proposal,
        source: res.source,
        fallbackReason: res.fallbackReason,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      const errMsg: ExtendedChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `Unable to process request: ${err?.message || 'Unknown error'}`,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveProposal = async (proposalId: string) => {
    if (!user || processingProposalId === proposalId) return;
    const msg = messages.find((m) => m.proposal?.id === proposalId);
    if (!msg?.proposal || msg.proposal.status !== 'pending') return;

    setProcessingProposalId(proposalId);
    try {
      await approveProposal(user.id, msg.proposal);
      setMessages((prev) =>
        prev.map((m) =>
          m.proposal?.id === proposalId && m.proposal
            ? { ...m, proposal: { ...m.proposal, status: 'approved' } }
            : m
        )
      );
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `Could not save approved reminders: ${err?.message || 'Validation error'}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setProcessingProposalId(null);
    }
  };

  const handleRejectProposal = async (proposalId: string) => {
    if (!user || processingProposalId === proposalId) return;
    setProcessingProposalId(proposalId);
    try {
      await rejectProposal(proposalId, user.id);
      setMessages((prev) =>
        prev.map((m) =>
          m.proposal?.id === proposalId && m.proposal
            ? { ...m, proposal: { ...m.proposal, status: 'rejected' } }
            : m
        )
      );
    } finally {
      setProcessingProposalId(null);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Bot className="text-purple-600" /> MediCare Agentic AI
          </h1>
          <p className="text-sm text-gray-500">
            Reads your medicines, checks interactions, and asks for your approval before setting reminders.
          </p>
        </div>
        <div className="self-start text-xs font-medium px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 flex items-center gap-1.5 text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-800">
          {cloudAiReady ? (
            <>
              <ShieldCheck size={14} className="text-green-500" />
              Secure Edge AI Active
            </>
          ) : (
            <>
              <WifiOff size={14} className="text-amber-500" />
              Offline Fallback Mode
            </>
          )}
        </div>
      </div>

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
              {msg.role === 'assistant' && msg.source && (
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium">
                  {msg.source === 'live_ai' ? (
                    <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300">
                      Live Cloud AI
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                      {msg.fallbackReason || 'Offline Local Fallback'}
                    </span>
                  )}
                </div>
              )}

              <div className="whitespace-pre-line">{msg.content}</div>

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
          placeholder="Ask anything about your medicines, timings, or precautions..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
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
