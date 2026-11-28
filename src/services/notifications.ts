import { Capacitor } from '@capacitor/core';
import type { MedicationSchedule, Medication } from '@/types';

export const notificationService = {
  async requestPermission(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const result = await LocalNotifications.requestPermissions();
        return result.display === 'granted';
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
    }
  },

  async cancelReminder(scheduleId: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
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
