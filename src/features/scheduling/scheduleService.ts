import { format } from 'date-fns';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { offlineService } from '@/services/offline';
import { notificationService } from '@/services/notifications';
import { medicationService } from '@/features/medication/medicationService';
import type { MedicationSchedule, DoseLog } from '@/types';

export const scheduleService = {
  async getAllSchedules(userId: string): Promise<MedicationSchedule[]> {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('medication_schedules')
          .select('*, medication:medications(*)')
          .eq('is_active', true)
          .order('scheduled_time', { ascending: true });
        if (!error && data && data.length > 0) {
          await offlineService.cacheSchedules(data);
          return data.filter(s => s.medication?.user_id === userId);
        }
      } catch {}
    }

    const meds = await medicationService.getAll(userId);
    const cached = await offlineService.getCachedSchedules();
    if (cached.length > 0) {
      return cached.map(s => ({
        ...s,
        medication: s.medication || meds.find(m => m.id === s.medication_id),
      }));
    }

    // Seed sample schedules linked to seeded medications
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const defaultTimes = ['08:30', '09:00', '21:30'];
    const defaultMeals: MedicationSchedule['meal_relation'][] = ['with_meal', 'after_meal', 'any'];

    const defaultSchedules: MedicationSchedule[] = meds.slice(0, 3).map((med, idx) => ({
      id: `sched-${idx + 1}`,
      medication_id: med.id,
      scheduled_time: defaultTimes[idx % defaultTimes.length],
      frequency: 'daily',
      start_date: todayStr,
      meal_relation: defaultMeals[idx % defaultMeals.length],
      is_active: true,
      created_at: new Date().toISOString(),
      medication: med,
    }));

    await offlineService.cacheSchedules(defaultSchedules);
    return defaultSchedules;
  },

  async createSchedule(schedule: Partial<MedicationSchedule>): Promise<MedicationSchedule> {
    const meds = await offlineService.getCachedMedications();
    const med = meds.find(m => m.id === schedule.medication_id);

    const newSched: MedicationSchedule = {
      id: crypto.randomUUID(),
      medication_id: schedule.medication_id!,
      scheduled_time: schedule.scheduled_time || '09:00',
      frequency: schedule.frequency || 'daily',
      start_date: schedule.start_date || new Date().toISOString().split('T')[0],
      meal_relation: schedule.meal_relation || 'any',
      is_active: true,
      created_at: new Date().toISOString(),
      medication: med,
    };

    const current = await offlineService.getCachedSchedules();
    await offlineService.cacheSchedules([...current, newSched]);

    if (med) {
      await notificationService.scheduleMedicineReminder(newSched, med);
    }

    if (isSupabaseConfigured) {
      try {
        await supabase.from('medication_schedules').insert(newSched);
      } catch {
        await offlineService.addToSyncQueue({
          table_name: 'medication_schedules',
          operation: 'insert',
          record_id: newSched.id,
          data: newSched as any,
          created_at: new Date().toISOString(),
        });
      }
    }

    return newSched;
  },

  async getTodayDoses(userId: string): Promise<DoseLog[]> {
    const schedules = await this.getAllSchedules(userId);
    const cachedLogs = await offlineService.getCachedDoseLogs();
    const today = format(new Date(), 'yyyy-MM-dd');

    const todayLogs: DoseLog[] = schedules.map(s => {
      const existing = cachedLogs.find(l => l.schedule_id === s.id && l.scheduled_for.startsWith(today));
      if (existing) {
        return { ...existing, schedule: s };
      }
      return {
        id: `dose-${s.id}-${today}`,
        schedule_id: s.id,
        scheduled_for: `${today}T${s.scheduled_time}:00`,
        status: 'pending',
        created_at: new Date().toISOString(),
        schedule: s,
      };
    });

    await offlineService.cacheDoseLogs(todayLogs);
    return todayLogs;
  },

  async markDose(doseId: string, status: 'taken' | 'skipped'): Promise<DoseLog | undefined> {
    const cached = await offlineService.getCachedDoseLogs();
    const markedAt = new Date().toISOString();
    const targetDose = cached.find(d => d.id === doseId);

    const updated = cached.map(d =>
      d.id === doseId ? { ...d, status, marked_at: markedAt } : d
    );
    await offlineService.cacheDoseLogs(updated);

    // Decrement medication stock when marked taken
    if (status === 'taken' && targetDose?.schedule?.medication_id) {
      const meds = await offlineService.getCachedMedications();
      const med = meds.find(m => m.id === targetDose.schedule!.medication_id);
      if (med && med.quantity_remaining > 0) {
        await medicationService.update(med.id, {
          quantity_remaining: med.quantity_remaining - 1,
        });
      }
    }

    if (isSupabaseConfigured) {
      try {
        await supabase.from('dose_logs').upsert({ id: doseId, status, marked_at: markedAt });
      } catch {
        await offlineService.addToSyncQueue({
          table_name: 'dose_logs',
          operation: 'update',
          record_id: doseId,
          data: { status, marked_at: markedAt },
          created_at: markedAt,
        });
      }
    }

    return updated.find(d => d.id === doseId);
  },

  subscribeToDoseLogs(onChange: () => void): () => void {
    if (!isSupabaseConfigured) return () => {};
    const channel = supabase
      .channel('dose-logs-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'dose_logs' },
        () => onChange()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};
