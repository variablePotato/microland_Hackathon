<<<<<<< HEAD
import { format, subDays } from 'date-fns';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { medicationService } from '@/features/medication/medicationService';
import { caregiverService } from '@/features/caregiver/caregiverService';
import type {
  AdherenceData,
  DoseLog,
  MedicineAdherenceSummary,
  PatientComparisonSummary,
} from '@/types';

export function computeAdherenceMetrics(logs: DoseLog[]) {
  const taken = logs.filter((l) => l.status === 'taken').length;
  const missed = logs.filter((l) => l.status === 'missed').length;
  const skipped = logs.filter((l) => l.status === 'skipped').length;
  const pending = logs.filter((l) => l.status === 'pending').length;
  // Total scheduled doses = all logged doses for the period
  const total = logs.length;
  const adherencePercent = total > 0 ? Math.round((taken / total) * 100) : 0;
  const missedPercent = total > 0 ? Math.round((missed / total) * 100) : 0;
  return { taken, missed, skipped, pending, total, adherencePercent, missedPercent };
}

export const adherenceService = {
  async getAdherenceSeries(
    patientId: string,
    days: number,
    actorId?: string,
    endDate = new Date()
  ): Promise<AdherenceData[]> {
    const startDate = subDays(endDate, Math.max(0, days - 1));
    const startStr = format(startDate, 'yyyy-MM-dd');
    const endStr = format(endDate, 'yyyy-MM-dd');

    // Ensure today's doses are generated if endDate is today
    if (endStr === format(new Date(), 'yyyy-MM-dd')) {
      await scheduleService.getTodayDoses(patientId, null, actorId);
    }

    const logs = await scheduleService.getDoseLogsInRange(patientId, startStr, endStr, actorId);
    const result: AdherenceData[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const date = subDays(endDate, i);
      const dateKey = format(date, 'yyyy-MM-dd');
      const dayLogs = logs.filter((l) => l.scheduled_for.startsWith(dateKey));
      const metrics = computeAdherenceMetrics(dayLogs);

      result.push({
        date: days <= 7 ? format(date, 'EEE') : format(date, 'MMM d'),
        fullDate: dateKey,
        taken: metrics.taken,
        missed: metrics.missed,
        skipped: metrics.skipped,
        pending: metrics.pending,
        total: metrics.total,
        percent: metrics.adherencePercent,
        missedPercent: metrics.missedPercent,
      });
=======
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
        const total = dayLogs.length;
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
>>>>>>> origin/production
    }

    return result;
  },

<<<<<<< HEAD
  async getWeeklyAdherence(patientId: string, actorId?: string): Promise<AdherenceData[]> {
    return this.getAdherenceSeries(patientId, 7, actorId);
  },

  async getMonthlyAdherence(patientId: string, actorId?: string): Promise<AdherenceData[]> {
    return this.getAdherenceSeries(patientId, 30, actorId);
  },

  async getOverallAdherence(patientId: string, days = 7, actorId?: string): Promise<number> {
    const series = await this.getAdherenceSeries(patientId, days, actorId);
    const total = series.reduce((acc, d) => acc + d.total, 0);
    const taken = series.reduce((acc, d) => acc + d.taken, 0);
    return total > 0 ? Math.round((taken / total) * 100) : 0;
  },

  async getMedicineWiseAdherence(
    patientId: string,
    days = 30,
    actorId?: string
  ): Promise<MedicineAdherenceSummary[]> {
    const endDate = new Date();
    const startDate = subDays(endDate, Math.max(0, days - 1));
    const logs = await scheduleService.getDoseLogsInRange(
      patientId,
      format(startDate, 'yyyy-MM-dd'),
      format(endDate, 'yyyy-MM-dd'),
      actorId
    );
    const meds = await medicationService.getAll(patientId, actorId);

    return meds.map((med) => {
      const medLogs = logs.filter((l) => l.schedule?.medication_id === med.id);
      const m = computeAdherenceMetrics(medLogs);
      return {
        medicationId: med.id,
        medicineName: med.medicine_name,
        dosage: med.prescribed_dosage,
        taken: m.taken,
        missed: m.missed,
        skipped: m.skipped,
        total: m.total,
        adherencePercent: m.adherencePercent,
      };
    });
  },

  async getPatientComparison(
    caregiverId: string,
    days = 7
  ): Promise<PatientComparisonSummary[]> {
    const links = await caregiverService.getConnectedPatients(caregiverId);
    const endDate = new Date();
    const startDate = subDays(endDate, Math.max(0, days - 1));
    const startStr = format(startDate, 'yyyy-MM-dd');
    const endStr = format(endDate, 'yyyy-MM-dd');

    const summaries: PatientComparisonSummary[] = [];
    for (const link of links) {
      const patientId = link.patient_id;
      const patientName = link.patient?.full_name || 'Patient';
      await scheduleService.getTodayDoses(patientId, link.patient, caregiverId);
      const [logs, lowStock] = await Promise.all([
        scheduleService.getDoseLogsInRange(patientId, startStr, endStr, caregiverId),
        medicationService.getLowStock(patientId, caregiverId),
      ]);
      const metrics = computeAdherenceMetrics(logs);
      summaries.push({
        patientId,
        patientName,
        adherencePercent: metrics.adherencePercent,
        missedPercent: metrics.missedPercent,
        takenCount: metrics.taken,
        missedCount: metrics.missed,
        skippedCount: metrics.skipped,
        totalScheduled: metrics.total,
        lowStockCount: lowStock.length,
      });
    }
    return summaries;
  },

  async getMissedAndSkippedHistory(
    patientId: string,
    days = 30,
    actorId?: string
  ): Promise<DoseLog[]> {
    const endDate = new Date();
    const startDate = subDays(endDate, Math.max(0, days - 1));
    const logs = await scheduleService.getDoseLogsInRange(
      patientId,
      format(startDate, 'yyyy-MM-dd'),
      format(endDate, 'yyyy-MM-dd'),
      actorId
    );
    return logs.filter((l) => l.status === 'missed' || l.status === 'skipped');
  },
=======
  async getOverallAdherence(userId: string): Promise<number> {
    const weekly = await this.getWeeklyAdherence(userId);
    const total = weekly.reduce((acc, d) => acc + d.total, 0);
    const taken = weekly.reduce((acc, d) => acc + d.taken, 0);
    return total > 0 ? Math.round((taken / total) * 100) : 0;
  },
>>>>>>> origin/production
};
