import { Capacitor } from '@capacitor/core';
<<<<<<< HEAD
import { offlineService } from '@/services/offline';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { appNotificationService } from '@/features/notifications/appNotificationService';
import { formatTime12h, isWithinQuietHours } from '@/utils/id';
import type { MedicationSchedule, Medication, DoseLog, Profile } from '@/types';

export const REMINDER_INTERVAL_MINUTES = 30;
const REMINDER_INTERVAL_MS = REMINDER_INTERVAL_MINUTES * 60 * 1000;

export function playReminderChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.18;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  } catch {
    // Audio context may be blocked before user interaction
  }
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

export interface ReminderEvaluationResult {
  dueDose: DoseLog | null;
  reminderRound: number;
  unconfirmedEscalated: DoseLog[];
}
=======
import type { MedicationSchedule, Medication } from '@/types';
>>>>>>> origin/production

export const notificationService = {
  async requestPermission(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const result = await LocalNotifications.requestPermissions();
        return result.display === 'granted';
<<<<<<< HEAD
      } catch {
        return false;
      }
    }
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') return true;
      if (Notification.permission !== 'denied') {
        return (await Notification.requestPermission()) === 'granted';
      }
    }
    return false;
  },

  async scheduleMedicineReminder(
    schedule: MedicationSchedule,
    medication: Medication,
    reminderLimit = 4
  ): Promise<void> {
    if (schedule.reminder_enabled === false) return;
    const [hours, minutes] = schedule.scheduled_time.split(':').map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return;

    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const notifications = [];
        // Schedule initial notification + 30-min follow-up slots up to reminderLimit
        for (let round = 0; round < Math.min(reminderLimit, 4); round++) {
          const totalMins = hours * 60 + minutes + round * REMINDER_INTERVAL_MINUTES;
          const rHour = Math.floor(totalMins / 60) % 24;
          const rMin = totalMins % 60;
          notifications.push({
            id: Math.abs(hashCode(`${schedule.id}:r${round}`)),
            title: round === 0 ? 'Time for your medicine' : `Medicine Reminder (${round + 1})`,
            body: `Take ${medication.medicine_name} — ${medication.prescribed_dosage}`,
            schedule: {
              on: { hour: rHour, minute: rMin },
              repeats: schedule.frequency === 'daily',
              allowWhileIdle: true,
            },
            channelId: 'medicine-reminders',
            smallIcon: 'ic_stat_pill',
            extra: { scheduleId: schedule.id, medicationId: medication.id, round },
          });
        }
        await LocalNotifications.schedule({ notifications });
      } catch (err) {
        console.error('Failed to schedule native notification:', err);
      }
    }
  },

  async syncAllReminders(schedules: MedicationSchedule[], reminderLimit = 4): Promise<void> {
    for (const s of schedules) {
      if (s.is_active && s.medication) {
        await this.scheduleMedicineReminder(s, s.medication, reminderLimit);
      }
=======
      } catch { return false; }
    }
    if ('Notification' in window) {
      return (await Notification.requestPermission()) === 'granted';
    }
    return true;
  },

  async scheduleMedicineReminder(schedule: MedicationSchedule, medication: Medication): Promise<void> {
    const notifId = Math.abs(hashCode(schedule.id));
    const [hours, minutes] = schedule.scheduled_time.split(':').map(Number);
    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        await LocalNotifications.schedule({
          notifications: [{
            id: notifId,
            title: '💊 Time for your medicine',
            body: `Take ${medication.medicine_name} — ${medication.prescribed_dosage}`,
            schedule: { on: { hour: hours, minute: minutes }, repeats: schedule.frequency === 'daily', allowWhileIdle: true },
            channelId: 'medicine-reminders',
            smallIcon: 'ic_stat_pill',
            extra: { scheduleId: schedule.id, medicationId: medication.id },
          }],
        });
      } catch (err) { console.error('Failed to schedule native notification:', err); }
    } else {
      console.log(`[Web Notification] Scheduled ${medication.medicine_name} at ${schedule.scheduled_time}`);
>>>>>>> origin/production
    }
  },

  async cancelReminder(scheduleId: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
<<<<<<< HEAD
        const ids = [0, 1, 2, 3, 4].map((r) => ({ id: Math.abs(hashCode(`${scheduleId}:r${r}`)) }));
        await LocalNotifications.cancel({ notifications: ids });
      } catch (err) {
        console.error('Failed to cancel notification:', err);
      }
    }
  },

  showBrowserNotification(title: string, body: string, tag?: string): void {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(title, {
          body,
          tag: tag || `medicare-${Date.now()}`,
        });
      } catch {}
    }
  },

  async snoozeDose(doseId: string, minutes = REMINDER_INTERVAL_MINUTES): Promise<string> {
    this.requestPermission().catch(() => {});
    const wakeAt = new Date(Date.now() + minutes * 60 * 1000).toISOString();
    const cached = await offlineService.getCachedDoseLogs();
    const target = cached.find((d) => d.id === doseId);
    const updated = cached.map((d) =>
      d.id === doseId ? { ...d, snoozed_until: wakeAt, next_reminder_at: wakeAt } : d
    );
    await offlineService.cacheDoseLogs(updated);

    if (isSupabaseConfigured && target) {
      try {
        await supabase.from('dose_logs').upsert(
          {
            id: target.id,
            schedule_id: target.schedule_id,
            scheduled_for: target.scheduled_for,
            status: target.status,
            snoozed_until: wakeAt,
            next_reminder_at: wakeAt,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'schedule_id,scheduled_for' }
        );
      } catch {}
    }

    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
    return wakeAt;
  },

  async clearSnooze(doseId: string): Promise<void> {
    const cached = await offlineService.getCachedDoseLogs();
    const updated = cached.map((d) =>
      d.id === doseId ? { ...d, snoozed_until: undefined, next_reminder_at: undefined } : d
    );
    await offlineService.cacheDoseLogs(updated);
  },

  /**
   * Persistent 30-Minute Reminder Engine:
   * - Respects quiet hours & configurable reminder_limit
   * - Never duplicates reminders across restarts/devices (persists reminder_count & dedupe_key)
   * - Escalates to caregivers if still unconfirmed when reminder_limit is reached
   * - Stops immediately once status becomes 'taken' or 'skipped'
   */
  async evaluatePendingReminders(
    doses: DoseLog[],
    patientProfile: Profile | null,
    now = new Date()
  ): Promise<ReminderEvaluationResult> {
    const reminderLimit = patientProfile?.reminder_limit ?? 4;
    const quietStart = patientProfile?.quiet_hours_start || '22:00';
    const quietEnd = patientProfile?.quiet_hours_end || '07:00';
    const quietNow = isWithinQuietHours(now, quietStart, quietEnd);
    const nowMs = now.getTime();
    const unconfirmedEscalated: DoseLog[] = [];

    let dueDose: DoseLog | null = null;
    let dueRound = 0;

    const cached = await offlineService.getCachedDoseLogs();
    let cacheModified = false;
    const nextCache = [...cached];

    for (const dose of doses) {
      if (dose.status !== 'pending' || !dose.schedule?.medication) continue;
      if (dose.schedule.reminder_enabled === false) continue;

      const med = dose.schedule.medication;
      const scheduledMs = new Date(dose.scheduled_for).getTime();
      const snoozeMs = dose.snoozed_until ? new Date(dose.snoozed_until).getTime() : NaN;
      const hasPendingSnooze = !Number.isNaN(snoozeMs) && nowMs < snoozeMs;
      const isSnoozeExpired = !Number.isNaN(snoozeMs) && nowMs >= snoozeMs;

      // If user snoozed ("Remind Me Later" / AI reminder), wait until snoozed_until expires
      if (hasPendingSnooze) {
        continue;
      }

      // Otherwise wait until scheduled time (unless an explicit snooze/AI reminder expired)
      if (!isSnoozeExpired && (Number.isNaN(scheduledMs) || nowMs < scheduledMs)) {
        continue;
      }

      const currentCount = dose.reminder_count ?? 0;

      // Check if reminder limit reached without confirmation -> notify caregivers once
      if (currentCount >= reminderLimit) {
        unconfirmedEscalated.push(dose);
        if (patientProfile) {
          await appNotificationService.notifyAuthorizedCaregivers({
            patientId: patientProfile.id,
            patientName: patientProfile.full_name,
            type: 'unconfirmed_dose',
            severity: 'critical',
            title: 'Unconfirmed Medicine Alert',
            message: `${patientProfile.full_name} has not confirmed ${med.medicine_name} (${med.prescribed_dosage}) due at ${formatTime12h(
              dose.schedule.scheduled_time
            )} after ${currentCount} reminders.`,
            metadata: {
              dose_id: dose.id,
              medicine_name: med.medicine_name,
              scheduled_time: dose.schedule.scheduled_time,
            },
            dedupeKeyPrefix: `unconfirmed:${dose.id}`,
            sendPush: true,
          });
        }
        continue;
      }

      // Respect quiet hours for automatic reminders, but always honor an explicit user snooze/AI reminder
      if (quietNow && !isSnoozeExpired) continue;

      const lastMs = dose.last_reminded_at ? new Date(dose.last_reminded_at).getTime() : 0;

      const dueForNextInterval =
        isSnoozeExpired ||
        (currentCount === 0
          ? nowMs >= scheduledMs
          : lastMs > 0 && nowMs - lastMs >= REMINDER_INTERVAL_MS);

      if (dueForNextInterval && !dueDose) {
        const nextCount = currentCount + 1;
        const nextAt = new Date(nowMs + REMINDER_INTERVAL_MS).toISOString();
        const updatedDose: DoseLog = {
          ...dose,
          reminder_count: nextCount,
          last_reminded_at: now.toISOString(),
          next_reminder_at: nextCount < reminderLimit ? nextAt : undefined,
          snoozed_until: undefined,
        };

        const idx = nextCache.findIndex((c) => c.id === dose.id);
        if (idx >= 0) nextCache[idx] = updatedDose;
        else nextCache.push(updatedDose);
        cacheModified = true;

        dueDose = updatedDose;
        dueRound = nextCount;

        if (patientProfile) {
          const dedupeKey = `rem:${dose.id}:r${nextCount}`;
          await appNotificationService.create({
            recipient_id: patientProfile.id,
            patient_id: patientProfile.id,
            type: nextCount === 1 ? 'medicine_due' : 'medicine_reminder',
            severity: nextCount >= 3 ? 'warning' : 'info',
            title:
              nextCount === 1
                ? `Time for ${med.medicine_name}`
                : `Reminder ${nextCount}/${reminderLimit}: ${med.medicine_name}`,
            message: `Please take ${med.prescribed_dosage} (${formatTime12h(
              dose.schedule.scheduled_time
            )}).`,
            metadata: { dose_id: dose.id, round: nextCount },
            dedupe_key: dedupeKey,
          });
        }

        this.showBrowserNotification(
          nextCount === 1 ? `Time for ${med.medicine_name}` : `Reminder: ${med.medicine_name}`,
          `Take ${med.prescribed_dosage} (${formatTime12h(dose.schedule.scheduled_time)})`,
          `dose-${dose.id}-r${nextCount}`
        );
      }
    }

    if (cacheModified) {
      await offlineService.cacheDoseLogs(nextCache);
    }

    return { dueDose, reminderRound: dueRound, unconfirmedEscalated };
  },
};
=======
        await LocalNotifications.cancel({ notifications: [{ id: Math.abs(hashCode(scheduleId)) }] });
      } catch (err) { console.error('Failed to cancel notification:', err); }
    }
  },
};

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
>>>>>>> origin/production
