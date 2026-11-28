import { Capacitor } from '@capacitor/core';
import type { MedicationSchedule, Medication } from '@/types';

const webTimers = new Map<string, number>();

export const notificationService = {
  async requestPermission(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const result = await LocalNotifications.requestPermissions();
        return result.display === 'granted';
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

  playPingSound(): void {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {}
  },

  async triggerInstantPing(title: string, body: string): Promise<void> {
    this.playPingSound();

    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        await LocalNotifications.requestPermissions();
        await LocalNotifications.schedule({
          notifications: [
            {
              id: Math.floor(Date.now() % 100000),
              title,
              body,
              schedule: { at: new Date(Date.now() + 500) },
              smallIcon: 'ic_stat_pill',
            },
          ],
        });
        return;
      } catch {}
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      const granted = await this.requestPermission();
      if (granted) {
        new Notification(title, { body });
      }
    }
  },

  async scheduleMedicineReminder(
    schedule: MedicationSchedule,
    medication: Medication,
    remindBeforeMinutes: number = 0
  ): Promise<void> {
    const notifId = Math.abs(hashCode(`${schedule.id}-${remindBeforeMinutes}`));
    const [rawHours, rawMinutes] = schedule.scheduled_time.split(':').map(Number);

    // Compute alert time adjusted by remindBeforeMinutes (e.g. 20 min before)
    let totalMinutes = rawHours * 60 + rawMinutes - remindBeforeMinutes;
    if (totalMinutes < 0) totalMinutes += 24 * 60;
    const hours = Math.floor(totalMinutes / 60) % 24;
    const minutes = totalMinutes % 60;

    const title =
      remindBeforeMinutes > 0
        ? `⏰ Upcoming in ${remindBeforeMinutes} min: ${medication.medicine_name}`
        : `💊 Time for your medicine`;
    const body =
      remindBeforeMinutes > 0
        ? `Prepare to take ${medication.medicine_name} (${medication.prescribed_dosage}) at ${schedule.scheduled_time}`
        : `Take ${medication.medicine_name} — ${medication.prescribed_dosage}`;

    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        await LocalNotifications.requestPermissions();
        await LocalNotifications.schedule({
          notifications: [
            {
              id: notifId,
              title,
              body,
              schedule: {
                on: { hour: hours, minute: minutes },
                repeats: schedule.frequency === 'daily',
                allowWhileIdle: true,
              },
              channelId: 'medicine-reminders',
              smallIcon: 'ic_stat_pill',
              extra: { scheduleId: schedule.id, medicationId: medication.id },
            },
          ],
        });
      } catch (err) {
        console.error('Failed to schedule native notification:', err);
      }
      return;
    }

    // Web browser timer + Notification API fallback
    if (typeof window !== 'undefined') {
      const key = `${schedule.id}-${remindBeforeMinutes}`;
      const existing = webTimers.get(key);
      if (existing) window.clearTimeout(existing);

      const target = new Date();
      target.setHours(hours, minutes, 0, 0);
      const delayMs = target.getTime() - Date.now();

      if (delayMs > 0 && delayMs < 24 * 60 * 60 * 1000) {
        const timerId = window.setTimeout(() => {
          this.triggerInstantPing(title, body);
        }, delayMs);
        webTimers.set(key, timerId);
      }
      console.log(`[Web Notification] Scheduled ${medication.medicine_name} at ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} (${remindBeforeMinutes}m before)`);
    }
  },

  async cancelReminder(scheduleId: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        await LocalNotifications.cancel({ notifications: [{ id: Math.abs(hashCode(scheduleId)) }] });
      } catch (err) {
        console.error('Failed to cancel notification:', err);
      }
    }
  },
};

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return hash;
}
