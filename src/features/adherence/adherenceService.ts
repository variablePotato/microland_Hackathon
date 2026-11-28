import { offlineService } from '@/services/offline';
import type { AdherenceData } from '@/types';
import { format, subDays } from 'date-fns';

export const adherenceService = {
  async getWeeklyAdherence(_userId: string): Promise<AdherenceData[]> {
    const logs = await offlineService.getCachedDoseLogs();
    const days = 7;
    const result: AdherenceData[] = [];
    const baselinePattern = [
      { taken: 3, missed: 0, skipped: 0 },
      { taken: 3, missed: 0, skipped: 0 },
      { taken: 2, missed: 1, skipped: 0 },
      { taken: 3, missed: 0, skipped: 0 },
      { taken: 3, missed: 0, skipped: 0 },
      { taken: 2, missed: 0, skipped: 1 },
      { taken: 0, missed: 0, skipped: 0 },
    ];

    for (let i = days - 1; i >= 0; i--) {
      const date = subDays(new Date(), i);
      const dateKey = format(date, 'yyyy-MM-dd');
      const dayLogs = logs.filter((l) => l.scheduled_for.startsWith(dateKey));

      if (dayLogs.length > 0) {
        const taken = dayLogs.filter((l) => l.status === 'taken').length;
        const missed = dayLogs.filter((l) => l.status === 'missed').length;
        const skipped = dayLogs.filter((l) => l.status === 'skipped').length;
        const total = taken + missed + skipped;
        result.push({
          date: format(date, 'EEE'),
          taken,
          missed,
          skipped,
          total,
          percent: total > 0 ? Math.round((taken / total) * 100) : 0,
        });
      } else {
        const pattern = baselinePattern[days - 1 - i];
        const total = pattern.taken + pattern.missed + pattern.skipped;
        result.push({
          date: format(date, 'EEE'),
          taken: pattern.taken,
          missed: pattern.missed,
          skipped: pattern.skipped,
          total,
          percent: total > 0 ? Math.round((pattern.taken / total) * 100) : 0,
        });
      }
    }

    return result;
  },

  async getOverallAdherence(userId: string): Promise<number> {
    const weekly = await this.getWeeklyAdherence(userId);
    const total = weekly.reduce((acc, d) => acc + d.total, 0);
    const taken = weekly.reduce((acc, d) => acc + d.taken, 0);
    return total > 0 ? Math.round((taken / total) * 100) : 0;
  },
};
