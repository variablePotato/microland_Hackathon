import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getAIResponse, approveProposal, rejectProposal } from '@/features/ai-assistant/aiService';
import AIProposalCard from '@/components/AIProposalCard';
import type { ChatMessage } from '@/types';
import { Send, Bot, User, Sparkles } from 'lucide-react';

export default function AIAssistant() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: "Hello! I am your MediCare Agentic AI Assistant. Try asking me:\n\n👉 *\"I have BP + diabetes medicines. Make a simple schedule + precautions.\"*",
      timestamp: new Date().toISOString(),
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || input;
    if (!text.trim() || !user) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await getAIResponse(user.id, text);
      const botMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: res.message,
        proposal: res.proposal,
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [...prev, botMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveProposal = async (proposalId: string) => {
    if (!user) return;
    const msg = messages.find(m => m.proposal?.id === proposalId);
    if (msg && msg.proposal) {
      await approveProposal(user.id, msg.proposal);
      setMessages(prev => prev.map(m =>
        m.proposal?.id === proposalId
          ? { ...m, proposal: { ...m.proposal, status: 'approved' } }
          : m
      ));
    }
  };

  const handleRejectProposal = async (proposalId: string) => {
    await rejectProposal(proposalId);
    setMessages(prev => prev.map(m =>
      m.proposal?.id === proposalId
        ? { ...m, proposal: { ...m.proposal, status: 'rejected' } }
        : m
    ));
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="mb-4">
        <h1 className="page-title flex items-center gap-2">
          <Bot className="text-purple-600" /> MediCare Agentic AI
        </h1>
        <p className="text-sm text-gray-500">
          Bounded agentic AI: inspects your medicines, checks drug-drug interactions, proposes schedules, and waits for your confirmation.
        </p>
      </div>

      {/* Suggested Quick Prompt Pill */}
      <div className="mb-3">
        <button
          onClick={() => handleSend("I have BP + diabetes meds. Make a simple schedule + precautions.")}
          className="text-xs font-medium px-3.5 py-1.5 rounded-full bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-700 hover:bg-purple-100 flex items-center gap-1.5 transition-all"
        >
          <Sparkles size={14} /> Quick Demo Prompt: "I have BP + diabetes meds. Make a simple schedule + precautions."
        </button>
      </div>

      {/* Chat scroll area */}
      <div className="flex-1 overflow-y-auto space-y-4 p-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div className={`p-2 rounded-xl text-white ${msg.role === 'user' ? 'bg-medicare' : 'bg-purple-600'}`}>
              {msg.role === 'user' ? <User size={18} /> : <Bot size={18} />}
            </div>

            <div className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'bg-medicare/10 text-gray-900 dark:text-white'
                : 'bg-gray-50 dark:bg-gray-700/50 text-gray-800 dark:text-gray-200'
            }`}>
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
              Agent analyzing medications, safety databases, and optimal timings...
            </div>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={e => { e.preventDefault(); handleSend(); }}
        className="mt-4 flex gap-2"
      >
        <input
          type="text"
          className="input-field flex-1"
          placeholder="Ask for schedule optimizations, reminders, precautions..."
          value={input}
          onChange={e => setInput(e.target.value)}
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
