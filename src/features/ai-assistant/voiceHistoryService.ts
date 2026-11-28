import { supabase, isSupabaseConfigured } from '@/services/supabase';
import type { SupportedLanguage, UserRole, VoiceInteractionEntry } from '@/types';

const STORAGE_KEY = 'medicare_voice_history_v2';

function readLocal(): VoiceInteractionEntry[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

export const voiceHistoryService = {
  async record(entry: Omit<VoiceInteractionEntry, 'id' | 'created_at'>): Promise<void> {
    const item: VoiceInteractionEntry = {
      ...entry,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };

    const existing = readLocal();
    localStorage.setItem(STORAGE_KEY, JSON.stringify([item, ...existing].slice(0, 100)));

    if (isSupabaseConfigured) {
      try {
        await supabase.from('voice_interaction_history').insert(item);
      } catch {}
    }
  },

  async list(userId: string): Promise<VoiceInteractionEntry[]> {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('voice_interaction_history')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(30);
        if (!error && data) return data as VoiceInteractionEntry[];
      } catch {}
    }
    return readLocal().filter((v) => v.user_id === userId);
  },

  async logInteraction(
    userId: string,
    role: UserRole,
    language: SupportedLanguage,
    transcript: string,
    response: string,
    meta?: { patientId?: string; intent?: string; toolUsed?: string; actionTaken?: boolean }
  ) {
    await this.record({
      user_id: userId,
      patient_id: meta?.patientId,
      role,
      language,
      transcript,
      intent: meta?.intent,
      response,
      tool_used: meta?.toolUsed,
      action_taken: Boolean(meta?.actionTaken),
    });
  },
};
