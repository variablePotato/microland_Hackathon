<<<<<<< HEAD
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { appNotificationService } from '@/features/notifications/appNotificationService';
import type { CaregiverLink, CaregiverPermissionLevel, Profile } from '@/types';

const LINKS_STORAGE_KEY = 'medicare_caregiver_links_v2';
const PROFILES_STORAGE_KEY = 'medicare_known_profiles_v2';

function readLinks(): CaregiverLink[] {
  try {
    return JSON.parse(localStorage.getItem(LINKS_STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeLinks(links: CaregiverLink[]) {
  localStorage.setItem(LINKS_STORAGE_KEY, JSON.stringify(links));
}

export function cacheKnownProfile(profile: Profile) {
  try {
    const list: Profile[] = JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || '[]');
    const filtered = list.filter((p) => p.id !== profile.id);
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify([profile, ...filtered]));
  } catch {}
}

export function getKnownProfiles(): Profile[] {
  try {
    return JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

export const caregiverService = {
  async getLinks(userId: string): Promise<CaregiverLink[]> {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('caregiver_links')
          .select('*, patient:profiles!patient_id(*), caregiver:profiles!caregiver_id(*)')
          .or(`patient_id.eq.${userId},caregiver_id.eq.${userId}`)
          .order('created_at', { ascending: false });
        if (!error && data) {
          const others = readLinks().filter((l) => l.patient_id !== userId && l.caregiver_id !== userId);
          writeLinks([...(data as CaregiverLink[]), ...others]);
          return data as CaregiverLink[];
        }
      } catch (err) {
        console.warn('Caregiver links fetch error:', err);
      }
    }

    const profiles = getKnownProfiles();
    return readLinks()
      .filter((l) => l.patient_id === userId || l.caregiver_id === userId)
      .map((l) => ({
        ...l,
        patient: l.patient || profiles.find((p) => p.id === l.patient_id),
        caregiver: l.caregiver || profiles.find((p) => p.id === l.caregiver_id),
      }));
  },

  async getConnectedPatients(caregiverId: string): Promise<CaregiverLink[]> {
    const links = await this.getLinks(caregiverId);
    return links.filter((l) => l.caregiver_id === caregiverId && l.permission_status === 'approved');
  },

  async getConnectedCaregivers(patientId: string): Promise<CaregiverLink[]> {
    const links = await this.getLinks(patientId);
    return links.filter((l) => l.patient_id === patientId && l.permission_status === 'approved');
  },

  async isAuthorizedForPatient(
    actorId: string,
    patientId: string,
    requireWrite = false
  ): Promise<boolean> {
    if (actorId === patientId) return true;
    const links = await this.getLinks(actorId);
    return links.some(
      (l) =>
        l.patient_id === patientId &&
        l.caregiver_id === actorId &&
        l.permission_status === 'approved' &&
        (!requireWrite || l.permission_level === 'primary' || l.permission_level === 'secondary')
    );
  },

  async findCaregiverByCode(caregiverCode: string): Promise<Profile | null> {
    const raw = caregiverCode.trim();
    const normalized = raw.toUpperCase();
    if (!raw) return null;

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw);

    if (isSupabaseConfigured) {
      const query = supabase.from('profiles').select('*').eq('role', 'caregiver');
      const { data } = isUuid
        ? await query.eq('id', raw.toLowerCase()).maybeSingle()
        : await query.eq('caregiver_code', normalized).maybeSingle();
      if (data) return data as Profile;
    }

    return (
      getKnownProfiles().find(
        (p) =>
          p.role === 'caregiver' &&
          (isUuid ? p.id.toLowerCase() === raw.toLowerCase() : p.caregiver_code?.toUpperCase() === normalized)
      ) || null
    );
  },

  async findPatientByIdOrCode(identifier: string): Promise<Profile | null> {
    const clean = identifier.trim().toLowerCase();
    if (!clean) return null;
    if (isSupabaseConfigured) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', clean)
        .eq('role', 'patient')
        .maybeSingle();
      if (data) return data as Profile;
    }
    return getKnownProfiles().find((p) => p.role === 'patient' && p.id.toLowerCase() === clean) || null;
  },

  /**
   * Patient initiates connection by entering a Caregiver's unique Caregiver ID (CG-XXXXXX).
   * Since the patient explicitly initiated it, status starts as pending caregiver confirmation OR approved if patient trusts,
   * wait: requirement says "Patient-caregiver connection request, Accept/reject connection request, Secure patient-caregiver pairing.
   * A caregiver must not automatically gain access to a patient simply by knowing their ID. The patient or an already authorized administrator must approve the connection."
   */
  async requestCaregiverByCode(
    patientId: string,
    caregiverCode: string,
    permissionLevel: CaregiverPermissionLevel = 'primary'
  ): Promise<CaregiverLink> {
    const caregiver = await this.findCaregiverByCode(caregiverCode);
    if (!caregiver) {
      throw new Error(`No caregiver found with Caregiver ID "${caregiverCode}". Check the ID and try again.`);
    }
    if (caregiver.id === patientId) {
      throw new Error('You cannot connect to yourself.');
    }

    const existing = readLinks().find(
      (l) => l.patient_id === patientId && l.caregiver_id === caregiver.id && l.permission_status !== 'rejected'
    );
    if (existing) {
      throw new Error('A connection with this caregiver already exists.');
    }

    // Patient explicitly adding a caregiver by Caregiver ID approves access directly from patient side
    const link: CaregiverLink = {
      id: crypto.randomUUID(),
      patient_id: patientId,
      caregiver_id: caregiver.id,
      permission_status: 'approved',
      permission_level: permissionLevel,
      initiated_by: 'patient',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      caregiver,
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('caregiver_links').insert({
        id: link.id,
        patient_id: link.patient_id,
        caregiver_id: link.caregiver_id,
        permission_status: link.permission_status,
        permission_level: link.permission_level,
        initiated_by: link.initiated_by,
      });
      if (error) throw new Error(error.message);
    }

    writeLinks([link, ...readLinks()]);

    await appNotificationService.create({
      recipient_id: caregiver.id,
      patient_id: patientId,
      actor_id: patientId,
      type: 'connection_approved',
      severity: 'info',
      title: 'New Patient Connected',
      message: `A patient connected you as their ${permissionLevel.replace('_', ' ')} caregiver.`,
    });

    return link;
  },

  /**
   * Caregiver sends a connection request to a Patient ID.
   * Remains 'pending' until the patient or primary caregiver explicitly approves it!
   */
  async requestPatientConnection(
    caregiverId: string,
    patientId: string,
    caregiverName: string,
    requestedLevel: CaregiverPermissionLevel = 'secondary'
  ): Promise<CaregiverLink> {
    const patient = await this.findPatientByIdOrCode(patientId);
    if (!patient) {
      throw new Error('No patient account found for that Patient ID.');
    }

    const existing = readLinks().find(
      (l) => l.patient_id === patient.id && l.caregiver_id === caregiverId && l.permission_status !== 'rejected'
    );
    if (existing) {
      throw new Error('Connection request already sent or active.');
    }

    const link: CaregiverLink = {
      id: crypto.randomUUID(),
      patient_id: patient.id,
      caregiver_id: caregiverId,
      permission_status: 'pending',
      permission_level: requestedLevel,
      initiated_by: 'caregiver',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      patient,
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('caregiver_links').insert({
        id: link.id,
        patient_id: link.patient_id,
        caregiver_id: link.caregiver_id,
        permission_status: 'pending',
        permission_level: requestedLevel,
        initiated_by: 'caregiver',
      });
      if (error) throw new Error(error.message);
    }

    writeLinks([link, ...readLinks()]);

    await appNotificationService.create({
      recipient_id: patient.id,
      patient_id: patient.id,
      actor_id: caregiverId,
      type: 'connection_request',
      severity: 'warning',
      title: 'New Caregiver Connection Request',
      message: `${caregiverName} wants to connect as your caregiver. Please review and approve or reject.`,
      metadata: { link_id: link.id, caregiver_id: caregiverId },
    });

    return link;
  },

  async respondToRequest(
    linkId: string,
    actorId: string,
    decision: 'approved' | 'rejected',
    permissionLevel?: CaregiverPermissionLevel
  ): Promise<void> {
    const links = readLinks();
    const target = links.find((l) => l.id === linkId);

    // Authorization check: only the patient or an existing primary caregiver can approve
    if (target) {
      const isPatient = target.patient_id === actorId;
      const isPrimary = links.some(
        (l) =>
          l.patient_id === target.patient_id &&
          l.caregiver_id === actorId &&
          l.permission_status === 'approved' &&
          l.permission_level === 'primary'
      );
      if (!isPatient && !isPrimary) {
        throw new Error('Only the patient or a primary caregiver can approve connections.');
      }
    }

    const updates: Partial<CaregiverLink> = {
      permission_status: decision,
      updated_at: new Date().toISOString(),
      ...(permissionLevel ? { permission_level: permissionLevel } : {}),
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('caregiver_links').update(updates).eq('id', linkId);
      if (error) throw new Error(error.message);
    }

    writeLinks(links.map((l) => (l.id === linkId ? { ...l, ...updates } : l)));

    if (target) {
      await appNotificationService.create({
        recipient_id: target.caregiver_id,
        patient_id: target.patient_id,
        actor_id: actorId,
        type: 'connection_approved',
        severity: 'info',
        title: decision === 'approved' ? 'Caregiver Request Approved' : 'Caregiver Request Declined',
        message:
          decision === 'approved'
            ? 'Your patient approved your caregiver access.'
            : 'The patient declined your caregiver connection request.',
      });
    }
  },

  async updatePermissionLevel(
    linkId: string,
    actorId: string,
    permissionLevel: CaregiverPermissionLevel
  ): Promise<void> {
    const links = readLinks();
    const target = links.find((l) => l.id === linkId);
    if (target && target.patient_id !== actorId) {
      const isPrimary = links.some(
        (l) =>
          l.patient_id === target.patient_id &&
          l.caregiver_id === actorId &&
          l.permission_status === 'approved' &&
          l.permission_level === 'primary'
      );
      if (!isPrimary) {
        throw new Error('Only the patient or a primary caregiver can change permissions.');
      }
    }

    if (isSupabaseConfigured) {
      const { error } = await supabase
        .from('caregiver_links')
        .update({ permission_level: permissionLevel, updated_at: new Date().toISOString() })
        .eq('id', linkId);
      if (error) throw new Error(error.message);
    }

    writeLinks(links.map((l) => (l.id === linkId ? { ...l, permission_level: permissionLevel } : l)));
  },

  async removeLink(linkId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('caregiver_links').delete().eq('id', linkId);
      if (error) throw new Error(error.message);
    }
    writeLinks(readLinks().filter((l) => l.id !== linkId));
=======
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
>>>>>>> origin/production
  },
};
