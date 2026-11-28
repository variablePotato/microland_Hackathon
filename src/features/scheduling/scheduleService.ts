import { supabase } from '@/services/supabase';
import { offlineService } from '@/services/offline';
import { notificationService } from '@/services/notifications';
import type { MedicationSchedule, DoseLog } from '@/types';

export const scheduleService = {
  async getAllSchedules(userId: string): Promise<MedicationSchedule[]> {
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

    const cached = await offlineService.getCachedSchedules();
    if (cached.length > 0) return cached;

    // Seed sample schedules
    const meds = await offlineService.getCachedMedications();
    const defaultSchedules: MedicationSchedule[] = [
      {
        id: 'sched-1',
        medication_id: meds[0]?.id || 'med-1',
        scheduled_time: '08:30',
        frequency: 'daily',
        start_date: new Date().toISOString().split('T')[0],
        meal_relation: 'with_meal',
        is_active: true,
        created_at: new Date().toISOString(),
        medication: meds[0],
      },
      {
        id: 'sched-2',
        medication_id: meds[1]?.id || 'med-2',
        scheduled_time: '09:00',
        frequency: 'daily',
        start_date: new Date().toISOString().split('T')[0],
        meal_relation: 'after_meal',
        is_active: true,
        created_at: new Date().toISOString(),
        medication: meds[1],
      },
      {
        id: 'sched-3',
        medication_id: meds[2]?.id || 'med-3',
        scheduled_time: '21:30',
        frequency: 'daily',
        start_date: new Date().toISOString().split('T')[0],
        meal_relation: 'any',
        is_active: true,
        created_at: new Date().toISOString(),
        medication: meds[2],
      }
    ];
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

    // Schedule native notification
    if (med) {
      await notificationService.scheduleMedicineReminder(newSched, med);
    }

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

    return newSched;
  },

  async getTodayDoses(userId: string): Promise<DoseLog[]> {
    const schedules = await this.getAllSchedules(userId);
    const cachedLogs = await offlineService.getCachedDoseLogs();
    const today = new Date().toISOString().split('T')[0];

    // Generate today's dose logs from schedules if not present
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

  async markDose(doseId: string, status: 'taken' | 'skipped'): Promise<DoseLog> {
    const cached = await offlineService.getCachedDoseLogs();
    const updated = cached.map(d =>
      d.id === doseId ? { ...d, status, marked_at: new Date().toISOString() } : d
    );
    await offlineService.cacheDoseLogs(updated);

    try {
      await supabase.from('dose_logs').upsert({ id: doseId, status, marked_at: new Date().toISOString() });
    } catch {
      await offlineService.addToSyncQueue({
        table_name: 'dose_logs',
        operation: 'update',
        record_id: doseId,
        data: { status, marked_at: new Date().toISOString() },
        created_at: new Date().toISOString(),
      });
    }

    return updated.find(d => d.id === doseId)!;
  },
};
