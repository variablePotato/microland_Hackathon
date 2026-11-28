import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { offlineService } from '@/services/offline';
import { notificationService } from '@/services/notifications';
import { medicationService } from '@/features/medication/medicationService';
<<<<<<< HEAD
import { caregiverService } from '@/features/caregiver/caregiverService';
import { appNotificationService } from '@/features/notifications/appNotificationService';
import { deterministicUuid, getLocalDateString, formatTime12h } from '@/utils/id';
import type { MedicationSchedule, DoseLog, Profile } from '@/types';

export function isSameDayDose(dose: DoseLog): boolean {
  const today = getLocalDateString();
  return dose.scheduled_for.startsWith(today);
}

function isScheduleDueOnDate(schedule: MedicationSchedule, date: Date): boolean {
  if (!schedule.is_active) return false;
  const dateStr = getLocalDateString(date);
  if (schedule.start_date && dateStr < schedule.start_date) return false;
  if (schedule.end_date && dateStr > schedule.end_date) return false;

  if (schedule.frequency === 'daily') return true;
  if (schedule.frequency === 'weekly') {
    if (!schedule.days_of_week || schedule.days_of_week.length === 0) return true;
    return schedule.days_of_week.includes(date.getDay());
  }
  if (schedule.frequency === 'monthly') {
    const startDay = parseInt((schedule.start_date || dateStr).split('-')[2] || '1', 10);
    return date.getDate() === startDay;
  }
  return false; // as_needed
}

export const scheduleService = {
  async getAllSchedules(patientId: string, actorId?: string): Promise<MedicationSchedule[]> {
    if (actorId && actorId !== patientId) {
      const allowed = await caregiverService.isAuthorizedForPatient(actorId, patientId, false);
      if (!allowed) throw new Error('Unauthorized access to patient schedules.');
    }

    const meds = await medicationService.getAll(patientId, actorId);
    const medIds = new Set(meds.map((m) => m.id));

    if (isSupabaseConfigured && meds.length > 0) {
=======
import type { MedicationSchedule, DoseLog } from '@/types';

export const scheduleService = {
  async getAllSchedules(userId: string): Promise<MedicationSchedule[]> {
    if (isSupabaseConfigured) {
>>>>>>> origin/production
      try {
        const { data, error } = await supabase
          .from('medication_schedules')
          .select('*, medication:medications(*)')
<<<<<<< HEAD
          .in('medication_id', Array.from(medIds))
          .eq('is_active', true)
          .order('scheduled_time', { ascending: true });
        if (!error && data) {
          const allCached = await offlineService.getCachedSchedules();
          const others = allCached.filter((s) => !medIds.has(s.medication_id));
          await offlineService.cacheSchedules([...(data as MedicationSchedule[]), ...others]);
          return (data as MedicationSchedule[]).sort((a, b) =>
            a.scheduled_time.localeCompare(b.scheduled_time)
          );
        }
      } catch (err) {
        console.warn('Supabase schedule fetch fallback:', err);
      }
    }

    const cached = await offlineService.getCachedSchedules();
    return cached
      .filter((s) => medIds.has(s.medication_id) && s.is_active)
      .map((s) => ({
        ...s,
        medication: meds.find((m) => m.id === s.medication_id) || s.medication,
      }))
      .sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));
  },

  async createSchedule(
    schedule: Partial<MedicationSchedule>,
    actorId?: string
  ): Promise<MedicationSchedule> {
    const meds = await offlineService.getCachedMedications();
    const med = meds.find((m) => m.id === schedule.medication_id);

    if (med && actorId && actorId !== med.user_id) {
      const allowed = await caregiverService.isAuthorizedForPatient(actorId, med.user_id, true);
      if (!allowed) throw new Error('Unauthorized: cannot create schedule for this patient.');
    }
=======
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
    const todayStr = new Date().toISOString().split('T')[0];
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
>>>>>>> origin/production

    const newSched: MedicationSchedule = {
      id: crypto.randomUUID(),
      medication_id: schedule.medication_id!,
<<<<<<< HEAD
      scheduled_time: (schedule.scheduled_time || '09:00').slice(0, 5),
      frequency: schedule.frequency || 'daily',
      days_of_week: schedule.days_of_week,
      start_date: schedule.start_date || getLocalDateString(),
      end_date: schedule.end_date,
      meal_relation: schedule.meal_relation || 'any',
      reminder_enabled: schedule.reminder_enabled ?? true,
=======
      scheduled_time: schedule.scheduled_time || '09:00',
      frequency: schedule.frequency || 'daily',
      start_date: schedule.start_date || new Date().toISOString().split('T')[0],
      meal_relation: schedule.meal_relation || 'any',
>>>>>>> origin/production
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
<<<<<<< HEAD
      const dbRow = {
        id: newSched.id,
        medication_id: newSched.medication_id,
        scheduled_time: newSched.scheduled_time,
        frequency: newSched.frequency,
        days_of_week: newSched.days_of_week,
        start_date: newSched.start_date,
        end_date: newSched.end_date,
        meal_relation: newSched.meal_relation,
        reminder_enabled: newSched.reminder_enabled,
        is_active: true,
      };
      try {
        await supabase.from('medication_schedules').insert(dbRow);
=======
      try {
        await supabase.from('medication_schedules').insert(newSched);
>>>>>>> origin/production
      } catch {
        await offlineService.addToSyncQueue({
          table_name: 'medication_schedules',
          operation: 'insert',
          record_id: newSched.id,
<<<<<<< HEAD
          data: dbRow,
=======
          data: newSched as any,
>>>>>>> origin/production
          created_at: new Date().toISOString(),
        });
      }
    }

<<<<<<< HEAD
    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
    return newSched;
  },

  async updateSchedule(
    scheduleId: string,
    updates: Partial<MedicationSchedule>,
    actorId?: string
  ): Promise<void> {
    const cached = await offlineService.getCachedSchedules();
    const target = cached.find((s) => s.id === scheduleId);
    if (target?.medication && actorId && actorId !== target.medication.user_id) {
      const allowed = await caregiverService.isAuthorizedForPatient(
        actorId,
        target.medication.user_id,
        true
      );
      if (!allowed) throw new Error('Unauthorized: cannot update this schedule.');
    }

    const updated = cached.map((s) => (s.id === scheduleId ? { ...s, ...updates } : s));
    await offlineService.cacheSchedules(updated);

    if (isSupabaseConfigured) {
      const { medication: _m, ...dbUpdates } = updates as any;
      await supabase.from('medication_schedules').update(dbUpdates).eq('id', scheduleId);
    }
    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
  },

  async deleteSchedule(scheduleId: string, actorId?: string): Promise<void> {
    await this.updateSchedule(scheduleId, { is_active: false }, actorId);
    await notificationService.cancelReminder(scheduleId);
  },

  async getTodayDoses(
    patientId: string,
    patientProfile?: Profile | null,
    actorId?: string
  ): Promise<DoseLog[]> {
    const now = new Date();
    const today = getLocalDateString(now);
    const schedules = await this.getAllSchedules(patientId, actorId);
    const todaySchedules = schedules.filter((s) => isScheduleDueOnDate(s, now));
    const scheduleIds = todaySchedules.map((s) => s.id);

    let existingLogs: DoseLog[] = [];
    if (isSupabaseConfigured && scheduleIds.length > 0) {
      try {
        const { data, error } = await supabase
          .from('dose_logs')
          .select('*')
          .in('schedule_id', scheduleIds)
          .gte('scheduled_for', `${today}T00:00:00`)
          .lte('scheduled_for', `${today}T23:59:59`);
        if (!error && data) {
          existingLogs = data as DoseLog[];
        }
      } catch {}
    }

    const cachedLogs = await offlineService.getCachedDoseLogs();
    const graceMinutes = patientProfile?.grace_period_minutes ?? 60;
    const patientName = patientProfile?.full_name || 'Patient';

    const todayLogs: DoseLog[] = [];
    for (const s of todaySchedules) {
      const scheduledFor = `${today}T${s.scheduled_time.slice(0, 5)}:00`;
      const deterministicId = deterministicUuid(`dose:${s.id}:${today}`);
      const remote = existingLogs.find((l) => l.schedule_id === s.id);
      const local = cachedLogs.find(
        (l) => l.schedule_id === s.id && l.scheduled_for.startsWith(today)
      );
      let log: DoseLog = remote || local || {
        id: deterministicId,
        schedule_id: s.id,
        scheduled_for: scheduledFor,
        status: 'pending',
        reminder_count: 0,
        created_at: new Date().toISOString(),
      };
      if (remote && local && remote.status === 'pending') {
        log = {
          ...log,
          snoozed_until: remote.snoozed_until || local.snoozed_until,
          next_reminder_at: remote.next_reminder_at || local.next_reminder_at,
          reminder_count: Math.max(remote.reminder_count ?? 0, local.reminder_count ?? 0),
          last_reminded_at: remote.last_reminded_at || local.last_reminded_at,
        };
      }
      log = { ...log, schedule: s };

      // Transition pending -> missed if scheduled time + grace period has passed (never auto-mark taken!)
      if (log.status === 'pending') {
        const scheduledMs = new Date(scheduledFor).getTime();
        if (!Number.isNaN(scheduledMs) && now.getTime() > scheduledMs + graceMinutes * 60 * 1000) {
          log = {
            ...log,
            status: 'missed',
            action_source: 'auto_missed',
            updated_at: now.toISOString(),
          };
          // Persist missed transition & alert caregivers once (deduped)
          await this.persistDoseLog(log);
          if (s.medication) {
            await appNotificationService.notifyAuthorizedCaregivers({
              patientId,
              patientName,
              type: 'dose_missed',
              severity: 'critical',
              title: 'Missed Dose Alert',
              message: `${patientName} missed ${s.medication.medicine_name} (${s.medication.prescribed_dosage}) scheduled for ${formatTime12h(s.scheduled_time)}.`,
              metadata: {
                dose_id: log.id,
                medicine_name: s.medication.medicine_name,
                dosage: s.medication.prescribed_dosage,
                scheduled_time: s.scheduled_time,
              },
              dedupeKeyPrefix: `missed:${log.id}`,
              sendPush: true,
            });
          }
        }
      }

      todayLogs.push(log);
    }

    todayLogs.sort((a, b) =>
      (a.schedule?.scheduled_time || '').localeCompare(b.schedule?.scheduled_time || '')
    );

    const otherLogs = cachedLogs.filter(
      (l) => !(scheduleIds.includes(l.schedule_id) && l.scheduled_for.startsWith(today))
    );
    await offlineService.cacheDoseLogs([...otherLogs, ...todayLogs]);
    return todayLogs;
  },

  async persistDoseLog(log: DoseLog): Promise<void> {
    const row = {
      id: log.id,
      schedule_id: log.schedule_id,
      scheduled_for: log.scheduled_for,
      status: log.status,
      marked_at: log.marked_at || null,
      notes: log.notes || null,
      reminder_count: log.reminder_count ?? 0,
      last_reminded_at: log.last_reminded_at || null,
      next_reminder_at: log.next_reminder_at || null,
      snoozed_until: log.snoozed_until || null,
      action_source: log.action_source || 'manual',
      updated_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured) {
      try {
        await supabase.from('dose_logs').upsert(row, { onConflict: 'schedule_id,scheduled_for' });
      } catch {
        await offlineService.addToSyncQueue({
          table_name: 'dose_logs',
          operation: 'insert',
          record_id: log.id,
          data: row,
          created_at: new Date().toISOString(),
        });
      }
    }
  },

  async markDose(
    doseId: string,
    status: 'taken' | 'skipped',
    options?: {
      source?: DoseLog['action_source'];
      patientName?: string;
      notes?: string;
    }
  ): Promise<DoseLog | undefined> {
    const cached = await offlineService.getCachedDoseLogs();
    const targetDose = cached.find((d) => d.id === doseId);
    if (!targetDose) return undefined;

    const markedAt = new Date().toISOString();
    const updatedDose: DoseLog = {
      ...targetDose,
      status,
      marked_at: markedAt,
      snoozed_until: undefined,
      next_reminder_at: undefined,
      action_source: options?.source || 'manual',
      notes: options?.notes ?? targetDose.notes,
      updated_at: markedAt,
    };

    const updated = cached.map((d) => (d.id === doseId ? updatedDose : d));
    await offlineService.cacheDoseLogs(updated);
    await this.persistDoseLog(updatedDose);

    notificationService.clearSnooze(doseId);

    const medId = targetDose.schedule?.medication_id;
    const meds = await offlineService.getCachedMedications();
    const med = meds.find((m) => m.id === medId) || targetDose.schedule?.medication;

    if (status === 'taken' && targetDose.status !== 'taken' && med) {
      const nextStock = Math.max(0, med.quantity_remaining - 1);
      const updatedMed = await medicationService.update(med.id, { quantity_remaining: nextStock });

      // Check low-stock threshold and alert caregivers immediately
      if (updatedMed.quantity_remaining <= updatedMed.refill_threshold) {
        await appNotificationService.notifyAuthorizedCaregivers({
          patientId: med.user_id,
          patientName: options?.patientName,
          type: 'low_stock',
          severity: 'warning',
          title: 'Low Medicine Stock Alert',
          message: `${med.medicine_name} is down to ${updatedMed.quantity_remaining} units (threshold: ${updatedMed.refill_threshold}). Refill required soon.`,
          metadata: {
            medication_id: med.id,
            medicine_name: med.medicine_name,
            quantity_remaining: updatedMed.quantity_remaining,
          },
          dedupeKeyPrefix: `lowstock:${med.id}:${getLocalDateString()}`,
=======
    return newSched;
  },

  async getTodayDoses(userId: string): Promise<DoseLog[]> {
    const schedules = await this.getAllSchedules(userId);
    const cachedLogs = await offlineService.getCachedDoseLogs();
    const today = new Date().toISOString().split('T')[0];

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
>>>>>>> origin/production
        });
      }
    }

<<<<<<< HEAD
    // Skipped Medicine Alerts: immediately notify all authorized caregivers
    if (status === 'skipped' && med) {
      const schedTime = targetDose.schedule?.scheduled_time || '';
      const skipTimeStr = new Date(markedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const patientName = options?.patientName || 'Patient';

      await appNotificationService.notifyAuthorizedCaregivers({
        patientId: med.user_id,
        patientName,
        actorId: med.user_id,
        type: 'dose_skipped',
        severity: 'critical',
        title: 'Skipped Medicine Alert',
        message: `${patientName} skipped ${med.medicine_name} (${med.prescribed_dosage}) scheduled at ${formatTime12h(schedTime)} (skipped at ${skipTimeStr}).`,
        metadata: {
          dose_id: doseId,
          patient_name: patientName,
          medicine_name: med.medicine_name,
          dosage: med.prescribed_dosage,
          scheduled_time: schedTime,
          skip_time: markedAt,
        },
        dedupeKeyPrefix: `skipped:${doseId}:${markedAt.slice(0, 16)}`,
        sendPush: true,
      });
    }

    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
    return updatedDose;
  },

  async undoDose(doseId: string): Promise<DoseLog | undefined> {
    const cached = await offlineService.getCachedDoseLogs();
    const targetDose = cached.find((d) => d.id === doseId);
    if (!targetDose) return undefined;

    if (!isSameDayDose(targetDose)) {
      throw new Error('Doses can only be undone on the same day.');
    }

    if (targetDose.status !== 'taken' && targetDose.status !== 'skipped') {
      return targetDose;
    }

    const updatedDose: DoseLog = {
      ...targetDose,
      status: 'pending',
      marked_at: undefined,
      updated_at: new Date().toISOString(),
    };

    const updated = cached.map((d) => (d.id === doseId ? updatedDose : d));
    await offlineService.cacheDoseLogs(updated);
    await this.persistDoseLog(updatedDose);

    if (targetDose.status === 'taken' && targetDose.schedule?.medication_id) {
      const meds = await offlineService.getCachedMedications();
      const med = meds.find((m) => m.id === targetDose.schedule!.medication_id);
      if (med) {
        await medicationService.update(med.id, {
          quantity_remaining: med.quantity_remaining + 1,
        });
      }
    }

    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
    return updatedDose;
  },

  async getDoseLogsInRange(
    patientId: string,
    startDateStr: string,
    endDateStr: string,
    actorId?: string
  ): Promise<DoseLog[]> {
    const schedules = await this.getAllSchedules(patientId, actorId);
    const scheduleMap = new Map(schedules.map((s) => [s.id, s]));
    const scheduleIds = Array.from(scheduleMap.keys());
    if (scheduleIds.length === 0) return [];

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('dose_logs')
          .select('*')
          .in('schedule_id', scheduleIds)
          .gte('scheduled_for', `${startDateStr}T00:00:00`)
          .lte('scheduled_for', `${endDateStr}T23:59:59`)
          .order('scheduled_for', { ascending: false });
        if (!error && data) {
          return (data as DoseLog[]).map((l) => ({
            ...l,
            schedule: scheduleMap.get(l.schedule_id),
          }));
        }
      } catch {}
    }

    const cached = await offlineService.getCachedDoseLogs();
    return cached
      .filter(
        (l) =>
          scheduleIds.includes(l.schedule_id) &&
          l.scheduled_for >= `${startDateStr}T00:00:00` &&
          l.scheduled_for <= `${endDateStr}T23:59:59`
      )
      .map((l) => ({
        ...l,
        schedule: l.schedule || scheduleMap.get(l.schedule_id),
      }))
      .sort((a, b) => b.scheduled_for.localeCompare(a.scheduled_for));
=======
    return updated.find(d => d.id === doseId);
>>>>>>> origin/production
  },
};
