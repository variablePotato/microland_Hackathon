import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getAIResponse, executeConfirmedAssistantAction } from './aiService';
import type { ChatMessage, SupportedLanguage } from '@/types';

export function useAIChat() {
  const { user, profile, selectedPatientId } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: 'Namaste! I am your MediCare Voice & Medicine Assistant.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [loading, setLoading] = useState(false);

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

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await getAIResponse(ctx, text, messages);
      const botMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: res.message,
        language: res.language,
        pendingConfirmation: res.pendingConfirmation,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setLoading(false);
    }
  };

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
}
