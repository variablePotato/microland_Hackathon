import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { deterministicUuid } from '@/utils/id';
import type { AppNotification, AppNotificationType } from '@/types';

const STORAGE_KEY = 'medicare_notifications_v2';

function readLocal(): AppNotification[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeLocal(items: AppNotification[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 300)));
}

export const appNotificationService = {
  async listForUser(userId: string): Promise<AppNotification[]> {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('notifications')
          .select('*, patient:profiles!patient_id(id, full_name, phone, role)')
          .eq('recipient_id', userId)
          .order('created_at', { ascending: false })
          .limit(100);
        if (!error && data) {
          const others = readLocal().filter((n) => n.recipient_id !== userId);
          writeLocal([...data, ...others]);
          return data as AppNotification[];
        }
      } catch (err) {
        console.warn('Notification fetch failed, using cache:', err);
      }
    }
    return readLocal()
      .filter((n) => n.recipient_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async getUnreadCount(userId: string): Promise<number> {
    const items = await this.listForUser(userId);
    return items.filter((n) => !n.is_read).length;
  },

  async create(input: {
    recipient_id: string;
    patient_id: string;
    actor_id?: string;
    type: AppNotificationType;
    severity?: 'info' | 'warning' | 'critical';
    title: string;
    message: string;
    metadata?: Record<string, unknown>;
    dedupe_key?: string;
  }): Promise<AppNotification | null> {
    const existing = readLocal();
    if (input.dedupe_key && existing.some((n) => n.dedupe_key === input.dedupe_key)) {
      return null;
    }

    const notification: AppNotification = {
      id: input.dedupe_key ? deterministicUuid(input.dedupe_key) : crypto.randomUUID(),
      recipient_id: input.recipient_id,
      patient_id: input.patient_id,
      actor_id: input.actor_id,
      type: input.type,
      severity: input.severity || 'info',
      title: input.title,
      message: input.message,
      metadata: input.metadata || {},
      is_read: false,
      dedupe_key: input.dedupe_key,
      created_at: new Date().toISOString(),
    };

    writeLocal([notification, ...existing]);

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase
          .from('notifications')
          .upsert(notification, { onConflict: 'dedupe_key', ignoreDuplicates: true });
        if (error) console.warn('Notification insert error:', error.message);
      } catch (err) {
        console.warn('Notification remote save skipped:', err);
      }
    }

    window.dispatchEvent(new CustomEvent('medicare:notifications-updated'));
    return notification;
  },

  async notifyAuthorizedCaregivers(input: {
    patientId: string;
    patientName?: string;
    actorId?: string;
    type: AppNotificationType;
    severity?: 'info' | 'warning' | 'critical';
    title: string;
    message: string;
    metadata?: Record<string, unknown>;
    dedupeKeyPrefix?: string;
    sendPush?: boolean;
  }): Promise<void> {
    let caregiverIds: string[] = [];

    if (isSupabaseConfigured) {
      try {
        const { data } = await supabase
          .from('caregiver_links')
          .select('caregiver_id')
          .eq('patient_id', input.patientId)
          .eq('permission_status', 'approved');
        if (data) caregiverIds = data.map((r: any) => r.caregiver_id);
      } catch {}
    }

    if (caregiverIds.length === 0) {
      try {
        const links = JSON.parse(localStorage.getItem('medicare_caregiver_links_v2') || '[]');
        caregiverIds = links
          .filter((l: any) => l.patient_id === input.patientId && l.permission_status === 'approved')
          .map((l: any) => l.caregiver_id);
      } catch {}
    }

    for (const cgId of caregiverIds) {
      await this.create({
        recipient_id: cgId,
        patient_id: input.patientId,
        actor_id: input.actorId,
        type: input.type,
        severity: input.severity || 'warning',
        title: input.title,
        message: input.message,
        metadata: input.metadata,
        dedupe_key: input.dedupeKeyPrefix ? `${input.dedupeKeyPrefix}:${cgId}` : undefined,
      });
    }

    if (input.sendPush && isSupabaseConfigured && caregiverIds.length > 0) {
      try {
        await supabase.functions.invoke('notification-service', {
          body: {
            patient_id: input.patientId,
            patient_name: input.patientName,
            type: input.type,
            title: input.title,
            message: input.message,
            medicine_name: input.metadata?.medicine_name,
            scheduled_time: input.metadata?.scheduled_time,
          },
        });
      } catch {
        // Push edge function optional when offline
      }
    }
  },

  async markAsRead(notificationId: string): Promise<void> {
    const items = readLocal().map((n) => (n.id === notificationId ? { ...n, is_read: true } : n));
    writeLocal(items);
    if (isSupabaseConfigured) {
      await supabase.from('notifications').update({ is_read: true }).eq('id', notificationId);
    }
    window.dispatchEvent(new CustomEvent('medicare:notifications-updated'));
  },

  async markAllRead(userId: string): Promise<void> {
    const items = readLocal().map((n) => (n.recipient_id === userId ? { ...n, is_read: true } : n));
    writeLocal(items);
    if (isSupabaseConfigured) {
      await supabase.from('notifications').update({ is_read: true }).eq('recipient_id', userId).eq('is_read', false);
    }
    window.dispatchEvent(new CustomEvent('medicare:notifications-updated'));
  },

  async acknowledgeAlert(notificationId: string, caregiverId: string): Promise<void> {
    const now = new Date().toISOString();
    const items = readLocal().map((n) =>
      n.id === notificationId
        ? { ...n, is_read: true, acknowledged_at: now, acknowledged_by: caregiverId }
        : n
    );
    writeLocal(items);
    if (isSupabaseConfigured) {
      await supabase
        .from('notifications')
        .update({ is_read: true, acknowledged_at: now, acknowledged_by: caregiverId })
        .eq('id', notificationId);
    }
    window.dispatchEvent(new CustomEvent('medicare:notifications-updated'));
  },
};
