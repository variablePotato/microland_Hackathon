import type { TimeSlot } from '@/types';

/**
 * Generates a deterministic RFC-4122-compatible UUID v4-shaped string from an arbitrary seed.
 * Ensures idempotent dose_log IDs across app restarts and devices while remaining valid PostgreSQL UUIDs.
 */
export function deterministicUuid(seed: string): string {
  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  let h3 = 0x9e3779b9 ^ seed.length;
  let h4 = 0x85ebca6b ^ seed.length;

  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ ch, 2246822519);
    h4 = Math.imul(h4 ^ ch, 3266489917);
  }

  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  const raw = hex(h1) + hex(h2) + hex(h3) + hex(h4);
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-4${raw.slice(13, 16)}-a${raw.slice(17, 20)}-${raw.slice(20, 32)}`;
}

export function generateCaregiverCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `CG-${num}`;
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTimeSlot(timeHHMM: string): TimeSlot {
  const hour = parseInt(timeHHMM.split(':')[0] || '0', 10);
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export const TIME_SLOT_LABELS: Record<TimeSlot, { label: string; hiLabel: string; range: string }> = {
  morning: { label: 'Morning', hiLabel: 'सुबह (Morning)', range: '5:00 AM – 11:59 AM' },
  afternoon: { label: 'Afternoon', hiLabel: 'दोपहर (Afternoon)', range: '12:00 PM – 4:59 PM' },
  evening: { label: 'Evening', hiLabel: 'शाम (Evening)', range: '5:00 PM – 8:59 PM' },
  night: { label: 'Night', hiLabel: 'रात (Night)', range: '9:00 PM – 4:59 AM' },
};

export function formatTime12h(timeHHMM: string): string {
  const [hStr, mStr] = (timeHHMM || '00:00').split(':');
  const h = parseInt(hStr, 10);
  const m = mStr || '00';
  if (Number.isNaN(h)) return timeHHMM;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period}`;
}

export function isWithinQuietHours(now: Date, startHHMM = '22:00', endHHMM = '07:00'): boolean {
  const [sh, sm] = startHHMM.split(':').map(Number);
  const [eh, em] = endHHMM.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return false;

  const nowMins = now.getHours() * 60 + now.getMinutes();
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;

  if (startMins <= endMins) {
    return nowMins >= startMins && nowMins < endMins;
  }
  // Overnight quiet hours (e.g. 22:00 -> 07:00)
  return nowMins >= startMins || nowMins < endMins;
}
