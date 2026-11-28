import { supabase, isSupabaseConfigured } from '@/services/supabase';
import type { CaregiverLink } from '@/types';

const STORAGE_KEY = 'medicare_caregiver_links';

export const caregiverService = {
  async getLinks(userId: string): Promise<CaregiverLink[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('caregiver_links')
        .select('*, patient:profiles!patient_id(*), caregiver:profiles!caregiver_id(*)')
        .or(`patient_id.eq.${userId},caregiver_id.eq.${userId}`);
      if (!error && data) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return data;
      }
    }

    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) return JSON.parse(cached);

    return [];
  },

  async generateInviteCode(patientId: string): Promise<string> {
    const code = 'CARE-' + Math.floor(1000 + Math.random() * 9000);

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('caregiver_links')
        .insert({
          patient_id: patientId,
          caregiver_id: null,
          permission_status: 'pending',
          invite_code: code,
        })
        .select()
        .single();

      if (error) {
        throw new Error(error.message || 'Failed to generate caregiver invite code');
      }

      const current: CaregiverLink[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      localStorage.setItem(STORAGE_KEY, JSON.stringify([data, ...current]));
      return code;
    }

    const link: CaregiverLink = {
      id: crypto.randomUUID(),
      patient_id: patientId,
      caregiver_id: '',
      permission_status: 'pending',
      invite_code: code,
      created_at: new Date().toISOString(),
    };
    const current: CaregiverLink[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    localStorage.setItem(STORAGE_KEY, JSON.stringify([link, ...current]));
    return code;
  },

  async acceptInvite(code: string, caregiverId: string): Promise<void> {
    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode) {
      throw new Error('Please enter a valid invite code');
    }

    if (isSupabaseConfigured) {
      const { error } = await supabase.rpc('accept_caregiver_invite', {
        p_invite_code: normalizedCode,
      });
      if (error) {
        throw new Error(error.message || 'Invalid or expired invite code');
      }
      return;
    }

    const current: CaregiverLink[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    const idx = current.findIndex(
      (l) => l.invite_code === normalizedCode && l.permission_status === 'pending' && l.patient_id !== caregiverId
    );
    if (idx === -1) throw new Error('Invalid or expired invite code');
    current[idx] = {
      ...current[idx],
      caregiver_id: caregiverId,
      permission_status: 'approved',
      invite_code: undefined,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  },

  async removeLink(linkId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('caregiver_links').delete().eq('id', linkId);
      if (error) {
        throw new Error(error.message || 'Failed to remove caregiver link');
      }
    }

    const current: CaregiverLink[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current.filter((l) => l.id !== linkId)));
  },
};
