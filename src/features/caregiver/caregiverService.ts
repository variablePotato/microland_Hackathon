import { supabase } from '@/services/supabase';
import type { CaregiverLink } from '@/types';

const STORAGE_KEY = 'medicare_caregiver_links';

export const caregiverService = {
  async getLinks(userId: string): Promise<CaregiverLink[]> {
    try {
      const { data, error } = await supabase
        .from('caregiver_links')
        .select('*, patient:profiles!patient_id(*), caregiver:profiles!caregiver_id(*)')
        .or(`patient_id.eq.${userId},caregiver_id.eq.${userId}`);
      if (!error && data && data.length > 0) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return data;
      }
    } catch {}

    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) return JSON.parse(cached);

    const defaultLink: CaregiverLink[] = [
      {
        id: 'link-1',
        patient_id: userId,
        caregiver_id: 'cg-1',
        permission_status: 'approved',
        created_at: new Date().toISOString(),
        caregiver: {
          id: 'cg-1',
          full_name: 'Rahul Sharma (Son)',
          role: 'caregiver',
          theme: 'light',
          timezone: 'Asia/Kolkata',
          biometric_enabled: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      },
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultLink));
    return defaultLink;
  },

  async generateInviteCode(patientId?: string): Promise<string> {
    const code = 'CARE-' + Math.floor(1000 + Math.random() * 9000);
    const link: CaregiverLink = {
      id: crypto.randomUUID(),
      patient_id: patientId || 'demo-user-1',
      caregiver_id: patientId || 'demo-user-1',
      permission_status: 'pending',
      invite_code: code,
      created_at: new Date().toISOString(),
    };

    try {
      await supabase.from('caregiver_links').insert(link);
    } catch {}

    const current: CaregiverLink[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    localStorage.setItem(STORAGE_KEY, JSON.stringify([link, ...current]));
    return code;
  },

  async acceptInvite(code: string, caregiverId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('caregiver_links')
        .update({ caregiver_id: caregiverId, permission_status: 'approved' })
        .eq('invite_code', code)
        .eq('permission_status', 'pending');
      if (!error) return;
    } catch {}

    const current: CaregiverLink[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    const idx = current.findIndex((l) => l.invite_code === code && l.permission_status === 'pending');
    if (idx === -1) throw new Error('Invalid or expired invite code');
    current[idx] = { ...current[idx], caregiver_id: caregiverId, permission_status: 'approved' };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  },

  async removeLink(linkId: string): Promise<void> {
    try {
      await supabase.from('caregiver_links').delete().eq('id', linkId);
    } catch {}

    const current: CaregiverLink[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current.filter((l) => l.id !== linkId)));
  },
};
