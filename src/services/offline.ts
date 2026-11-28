import { Capacitor } from '@capacitor/core';
import type { Medication, MedicationSchedule, DoseLog, SyncQueueItem } from '@/types';

const DB_NAME = 'medicare_offline';

class OfflineService {
  private initialized = false;
  private db: any = null;

  async init(): Promise<void> {
    if (this.initialized) return;
    if (Capacitor.isNativePlatform()) {
      try {
        const { CapacitorSQLite } = await import('@capacitor-community/sqlite');
        this.db = CapacitorSQLite;
        await this.db.createConnection({ database: DB_NAME, version: 1, encrypted: false, mode: 'no-encryption' });
        await this.db.open({ database: DB_NAME });
        await this.createTables();
      } catch (err) { console.error('SQLite init failed, using localStorage fallback:', err); }
    }
    this.initialized = true;
  }

  private async createTables(): Promise<void> {
    if (!this.db) return;
    const tables = [
      `CREATE TABLE IF NOT EXISTS medications (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS schedules (id TEXT PRIMARY KEY, medication_id TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS dose_logs (id TEXT PRIMARY KEY, schedule_id TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS sync_queue (id TEXT PRIMARY KEY, table_name TEXT NOT NULL, operation TEXT NOT NULL, record_id TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL, synced INTEGER NOT NULL DEFAULT 0)`,
    ];
    for (const sql of tables) {
      await this.db.execute({ database: DB_NAME, statements: sql });
    }
  }

  async cacheMedications(meds: Medication[]): Promise<void> {
    if (this.db) {
      for (const med of meds) {
        await this.db.run({ database: DB_NAME, statement: 'INSERT OR REPLACE INTO medications (id, data, updated_at) VALUES (?, ?, ?)', values: [med.id, JSON.stringify(med), new Date().toISOString()] });
      }
    } else {
      localStorage.setItem('medicare_medications', JSON.stringify(meds));
    }
  }

  async getCachedMedications(): Promise<Medication[]> {
    if (this.db) {
      const result = await this.db.query({ database: DB_NAME, statement: 'SELECT data FROM medications', values: [] });
      return (result.values || []).map((r: any) => JSON.parse(r.data));
    }
    return JSON.parse(localStorage.getItem('medicare_medications') || '[]');
  }

  async cacheSchedules(schedules: MedicationSchedule[]): Promise<void> {
    if (this.db) {
      for (const s of schedules) {
        await this.db.run({ database: DB_NAME, statement: 'INSERT OR REPLACE INTO schedules (id, medication_id, data, updated_at) VALUES (?, ?, ?, ?)', values: [s.id, s.medication_id, JSON.stringify(s), new Date().toISOString()] });
      }
    } else {
      localStorage.setItem('medicare_schedules', JSON.stringify(schedules));
    }
  }

  async getCachedSchedules(): Promise<MedicationSchedule[]> {
    if (this.db) {
      const result = await this.db.query({ database: DB_NAME, statement: 'SELECT data FROM schedules', values: [] });
      return (result.values || []).map((r: any) => JSON.parse(r.data));
    }
    return JSON.parse(localStorage.getItem('medicare_schedules') || '[]');
  }

  async cacheDoseLogs(logs: DoseLog[]): Promise<void> {
    if (this.db) {
      for (const l of logs) {
        await this.db.run({ database: DB_NAME, statement: 'INSERT OR REPLACE INTO dose_logs (id, schedule_id, data, updated_at) VALUES (?, ?, ?, ?)', values: [l.id, l.schedule_id, JSON.stringify(l), new Date().toISOString()] });
      }
    } else {
      localStorage.setItem('medicare_dose_logs', JSON.stringify(logs));
    }
  }

  async getCachedDoseLogs(): Promise<DoseLog[]> {
    return JSON.parse(localStorage.getItem('medicare_dose_logs') || '[]');
  }

  async addToSyncQueue(item: Omit<SyncQueueItem, 'id' | 'synced'>): Promise<void> {
    const id = crypto.randomUUID();
    if (this.db) {
      await this.db.run({ database: DB_NAME, statement: 'INSERT INTO sync_queue (id, table_name, operation, record_id, data, created_at, synced) VALUES (?, ?, ?, ?, ?, ?, 0)', values: [id, item.table_name, item.operation, item.record_id, JSON.stringify(item.data), item.created_at] });
    } else {
      const queue = JSON.parse(localStorage.getItem('medicare_sync_queue') || '[]');
      queue.push({ ...item, id, synced: false });
      localStorage.setItem('medicare_sync_queue', JSON.stringify(queue));
    }
  }

  async getPendingSyncItems(): Promise<SyncQueueItem[]> {
    if (this.db) {
      const result = await this.db.query({ database: DB_NAME, statement: 'SELECT * FROM sync_queue WHERE synced = 0 ORDER BY created_at', values: [] });
      return (result.values || []).map((r: any) => ({ ...r, data: JSON.parse(r.data), synced: r.synced === 1 }));
    }
    return JSON.parse(localStorage.getItem('medicare_sync_queue') || '[]').filter((i: SyncQueueItem) => !i.synced);
  }

  async markSynced(id: string): Promise<void> {
    if (this.db) {
      await this.db.run({ database: DB_NAME, statement: 'UPDATE sync_queue SET synced = 1 WHERE id = ?', values: [id] });
    } else {
      const queue = JSON.parse(localStorage.getItem('medicare_sync_queue') || '[]');
      const idx = queue.findIndex((i: SyncQueueItem) => i.id === id);
      if (idx >= 0) { queue[idx].synced = true; localStorage.setItem('medicare_sync_queue', JSON.stringify(queue)); }
    }
  }

  async clearUserCache(): Promise<void> {
    const sensitiveKeys = [
      'medicare_medications',
      'medicare_schedules',
      'medicare_dose_logs',
      'medicare_caregiver_links',
      'medicare_sync_queue',
      'medicare_gemini_api_key',
    ];
    for (const key of sensitiveKeys) {
      localStorage.removeItem(key);
    }
    if (this.db) {
      const tables = ['medications', 'schedules', 'dose_logs', 'sync_queue'];
      for (const table of tables) {
        await this.db.execute({ database: DB_NAME, statements: `DELETE FROM ${table}` });
      }
    }
  }
}

export const offlineService = new OfflineService();
