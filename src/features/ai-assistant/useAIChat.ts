import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
<<<<<<< HEAD
import { getAIResponse, executeConfirmedAssistantAction } from './aiService';
import type { ChatMessage, SupportedLanguage } from '@/types';

export function useAIChat() {
  const { user, profile, selectedPatientId } = useAuth();
=======
import { getAIResponse, approveProposal, rejectProposal } from './aiService';
import type { ChatMessage } from '@/types';

export function useAIChat() {
  const { user } = useAuth();
>>>>>>> origin/production
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
<<<<<<< HEAD
      content: 'Namaste! I am your MediCare Voice & Medicine Assistant.',
=======
      content:
        'Hello! I am your MediCare Agentic AI Assistant. Try asking me:\n\n👉 *"I have BP + diabetes medicines. Make a simple schedule + precautions."*',
>>>>>>> origin/production
      timestamp: new Date().toISOString(),
    },
  ]);
  const [loading, setLoading] = useState(false);

<<<<<<< HEAD
  const ctx =
    user && profile
      ? {
          authUserId: user.id,
          role: profile.role,
          userName: profile.full_name,
          patientId: profile.role === 'caregiver' ? selectedPatientId || user.id : user.id,
          patientName: profile.full_name || 'Patient',
          patientProfile: profile.role === 'patient' ? profile : null,
        }
      : null;

  const sendMessage = async (text: string) => {
    if (!text.trim() || !ctx) return;
=======
  const sendMessage = async (text: string) => {
    if (!text.trim() || !user) return;
>>>>>>> origin/production

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
<<<<<<< HEAD
      const res = await getAIResponse(ctx, text, messages);
=======
      const res = await getAIResponse(user.id, text);
>>>>>>> origin/production
      const botMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: res.message,
<<<<<<< HEAD
        language: res.language,
        pendingConfirmation: res.pendingConfirmation,
=======
        proposal: res.proposal,
>>>>>>> origin/production
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setLoading(false);
    }
  };

<<<<<<< HEAD
  const confirmAction = async (
    msgId: string,
    pending: NonNullable<ChatMessage['pendingConfirmation']>,
    lang: SupportedLanguage = 'en'
  ) => {
    if (!ctx) return;
    const res = await executeConfirmedAssistantAction(ctx, pending, lang);
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, pendingConfirmation: undefined } : m)),
      {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: res.message,
        language: res.language,
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  return { messages, loading, sendMessage, confirmAction };
=======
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
    await rejectProposal(proposalId);
    setMessages((prev) =>
      prev.map((m) =>
        m.proposal?.id === proposalId
          ? { ...m, proposal: { ...m.proposal, status: 'rejected' } }
          : m
      )
    );
  };

  return { messages, loading, sendMessage, approve, reject };
>>>>>>> origin/production
}
