import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { offlineService } from '@/services/offline';
import type { Medication } from '@/types';

export const medicationService = {
  async getAll(userId: string): Promise<Medication[]> {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('medications')
          .select('*')
          .eq('user_id', userId)
          .eq('is_active', true)
          .order('created_at', { ascending: false });
        if (error) throw error;
        if (data && data.length > 0) {
          await offlineService.cacheMedications(data);
          return data;
        }
      } catch {
        // Offline fallback
      }
    }
    const cached = await offlineService.getCachedMedications();
    if (cached.length > 0) return cached;

    // Seed initial medications for elderly patient if empty
    const defaultMeds: Medication[] = [
      {
        id: 'med-1',
        user_id: userId,
        medicine_name: 'Metformin',
        generic_name: 'Metformin Hydrochloride',
        prescribed_dosage: '500mg',
        form: 'tablet',
        quantity_remaining: 28,
        refill_threshold: 6,
        instructions: 'Take with or right after breakfast',
        prescribed_by: 'Dr. Anita Mehta (Endocrinologist)',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'med-2',
        user_id: userId,
        medicine_name: 'Amlodipine',
        generic_name: 'Amlodipine Besylate',
        prescribed_dosage: '5mg',
        form: 'tablet',
        quantity_remaining: 14,
        refill_threshold: 5,
        instructions: 'Take once daily in the morning',
        prescribed_by: 'Dr. R. K. Sharma (Cardiologist)',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'med-3',
        user_id: userId,
        medicine_name: 'Atorvastatin',
        generic_name: 'Lipitor',
        prescribed_dosage: '20mg',
        form: 'tablet',
        quantity_remaining: 4,
        refill_threshold: 5,
        instructions: 'Take at night before bed',
        prescribed_by: 'Dr. R. K. Sharma (Cardiologist)',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
    ];
    await offlineService.cacheMedications(defaultMeds);
    return defaultMeds;
  },

  async create(userId: string, medication: Partial<Medication>): Promise<Medication> {
    const newMed: Medication = {
      id: crypto.randomUUID(),
      user_id: userId,
      medicine_name: medication.medicine_name || 'Medicine',
      generic_name: medication.generic_name,
      prescribed_dosage: medication.prescribed_dosage || '1 dose',
      form: medication.form || 'tablet',
      quantity_remaining: medication.quantity_remaining ?? 30,
      refill_threshold: medication.refill_threshold ?? 5,
      instructions: medication.instructions,
      prescribed_by: medication.prescribed_by,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured) {
      try {
        await supabase.from('medications').insert(newMed);
      } catch {
        await offlineService.addToSyncQueue({
          table_name: 'medications',
          operation: 'insert',
          record_id: newMed.id,
          data: newMed as any,
          created_at: new Date().toISOString(),
        });
      }
    }

    const current = await offlineService.getCachedMedications();
    await offlineService.cacheMedications([newMed, ...current]);
    return newMed;
  },

  async update(id: string, updates: Partial<Medication>): Promise<Medication> {
    const current = await offlineService.getCachedMedications();
    const updated = current.map(m => m.id === id ? { ...m, ...updates, updated_at: new Date().toISOString() } : m);
    await offlineService.cacheMedications(updated);

    if (isSupabaseConfigured) {
      try {
        await supabase.from('medications').update(updates).eq('id', id);
      } catch {
        await offlineService.addToSyncQueue({
          table_name: 'medications',
          operation: 'update',
          record_id: id,
          data: updates,
          created_at: new Date().toISOString(),
        });
      }
    }

    return updated.find(m => m.id === id)!;
  },

  async remove(id: string): Promise<void> {
    const current = await offlineService.getCachedMedications();
    const filtered = current.filter(m => m.id !== id);
    await offlineService.cacheMedications(filtered);

    const schedules = await offlineService.getCachedSchedules();
    const remainingSchedules = schedules.filter(s => s.medication_id !== id);
    await offlineService.cacheSchedules(remainingSchedules);

    const logs = await offlineService.getCachedDoseLogs();
    const validScheduleIds = new Set(remainingSchedules.map(s => s.id));
    await offlineService.cacheDoseLogs(logs.filter(l => validScheduleIds.has(l.schedule_id)));

    if (isSupabaseConfigured) {
      try {
        await supabase.from('medications').update({ is_active: false }).eq('id', id);
      } catch {
        await offlineService.addToSyncQueue({
          table_name: 'medications',
          operation: 'update',
          record_id: id,
          data: { is_active: false },
          created_at: new Date().toISOString(),
        });
      }
    }
  },

  async getLowStock(userId: string): Promise<Medication[]> {
    const meds = await this.getAll(userId);
    return meds.filter(m => m.quantity_remaining <= m.refill_threshold);
  },
};
