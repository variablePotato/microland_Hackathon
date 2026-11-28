import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getAIResponse, approveProposal, rejectProposal } from './aiService';
import type { ChatMessage } from '@/types';

export function useAIChat() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello! I am your MediCare Agentic AI Assistant. Try asking me:\n\n👉 *"I have BP + diabetes medicines. Make a simple schedule + precautions."*',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async (text: string) => {
    if (!text.trim() || !user) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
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
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setLoading(false);
    }
  };

  const approve = async (proposalId: string) => {
    if (!user) return;
    const target = messages.find((m) => m.proposal?.id === proposalId)?.proposal;
    if (!target) return;
    await approveProposal(user.id, target);
    setMessages((prev) =>
      prev.map((m) =>
        m.proposal?.id === proposalId
          ? { ...m, proposal: { ...m.proposal, status: 'approved' } }
          : m
      )
    );
  };

  const reject = async (proposalId: string) => {
    await rejectProposal(proposalId, user?.id);
    setMessages((prev) =>
      prev.map((m) =>
        m.proposal?.id === proposalId
          ? { ...m, proposal: { ...m.proposal, status: 'rejected' } }
          : m
      )
    );
  };

  return { messages, loading, sendMessage, approve, reject };
}
