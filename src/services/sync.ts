import { supabase } from './supabase';
import { offlineService } from './offline';
import type { SyncQueueItem } from '@/types';

class SyncService {
  private syncing = false;

  async syncPendingChanges(): Promise<{ synced: number; failed: number }> {
    if (this.syncing) return { synced: 0, failed: 0 };
    this.syncing = true;
<<<<<<< HEAD
    let synced = 0;
    let failed = 0;
=======
    let synced = 0, failed = 0;
>>>>>>> origin/production
    try {
      const pending = await offlineService.getPendingSyncItems();
      for (const item of pending) {
        try {
          await this.processItem(item);
          await offlineService.markSynced(item.id);
          synced++;
        } catch (err) {
          console.error(`Sync failed for ${item.table_name}/${item.record_id}:`, err);
          failed++;
        }
      }
<<<<<<< HEAD
    } finally {
      this.syncing = false;
    }
=======
    } finally { this.syncing = false; }
>>>>>>> origin/production
    return { synced, failed };
  }

  private async processItem(item: SyncQueueItem): Promise<void> {
    switch (item.operation) {
      case 'insert': {
<<<<<<< HEAD
        const conflictTarget = item.table_name === 'dose_logs' ? 'schedule_id,scheduled_for' : 'id';
        const { error } = await supabase
          .from(item.table_name)
          .upsert(item.data as any, { onConflict: conflictTarget });
=======
        const { error } = await supabase.from(item.table_name).upsert(item.data as any, { onConflict: 'id' });
>>>>>>> origin/production
        if (error) throw error;
        break;
      }
      case 'update': {
<<<<<<< HEAD
        const { error } = await supabase
          .from(item.table_name)
          .update(item.data as any)
          .eq('id', item.record_id);
=======
        const { error } = await supabase.from(item.table_name).update(item.data as any).eq('id', item.record_id);
>>>>>>> origin/production
        if (error) throw error;
        break;
      }
      case 'delete': {
        const { error } = await supabase.from(item.table_name).delete().eq('id', item.record_id);
        if (error) throw error;
        break;
      }
    }
  }

  async pullLatestData(userId: string): Promise<void> {
    try {
<<<<<<< HEAD
      const { data: meds } = await supabase
        .from('medications')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true);
      if (meds && meds.length > 0) await offlineService.cacheMedications(meds);
      const medIds = (meds || []).map((m: any) => m.id);
      if (medIds.length > 0) {
        const { data: schedules } = await supabase
          .from('medication_schedules')
          .select('*, medication:medications(*)')
          .in('medication_id', medIds)
          .eq('is_active', true);
        if (schedules && schedules.length > 0) await offlineService.cacheSchedules(schedules);
      }
    } catch (err) {
      console.error('Pull latest data failed:', err);
    }
=======
      const { data: meds } = await supabase.from('medications').select('*').eq('user_id', userId).eq('is_active', true);
      if (meds && meds.length > 0) await offlineService.cacheMedications(meds);
      const { data: schedules } = await supabase.from('medication_schedules').select('*, medication:medications(*)').eq('is_active', true);
      if (schedules && schedules.length > 0) await offlineService.cacheSchedules(schedules);
      const today = new Date().toISOString().split('T')[0];
      const { data: logs } = await supabase.from('dose_logs').select('*').gte('scheduled_for', today + 'T00:00:00').lte('scheduled_for', today + 'T23:59:59');
      if (logs && logs.length > 0) await offlineService.cacheDoseLogs(logs);
    } catch (err) { console.error('Pull latest data failed:', err); }
>>>>>>> origin/production
  }
}

export const syncService = new SyncService();
