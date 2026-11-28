import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { adherenceService } from '@/features/adherence/adherenceService';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { medicationService } from '@/features/medication/medicationService';
import { scheduleService } from '@/features/scheduling/scheduleService';
import AdherenceChart from '@/components/AdherenceChart';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type {
  AdherenceData,
  CaregiverLink,
  DoseLog,
  MedicineAdherenceSummary,
  PatientComparisonSummary,
  RefillForecast,
} from '@/types';
import { formatTime12h } from '@/utils/id';

export default function CaregiverAnalytics() {
  const { user, selectedPatientId } = useAuth();
  const [patients, setPatients] = useState<CaregiverLink[]>([]);
  const [filterPatientId, setFilterPatientId] = useState<string>(selectedPatientId || '');
  const [rangeDays, setRangeDays] = useState<1 | 7 | 30>(7);

  const [series, setSeries] = useState<AdherenceData[]>([]);
  const [medWise, setMedWise] = useState<MedicineAdherenceSummary[]>([]);
  const [comparisons, setComparisons] = useState<PatientComparisonSummary[]>([]);
  const [missedLogs, setMissedLogs] = useState<DoseLog[]>([]);
  const [forecasts, setForecasts] = useState<RefillForecast[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const links = await caregiverService.getConnectedPatients(user.id);
      setPatients(links);

      const activePid =
        filterPatientId && links.some((l) => l.patient_id === filterPatientId)
          ? filterPatientId
          : links[0]?.patient_id || '';

      if (activePid && activePid !== filterPatientId) {
        setFilterPatientId(activePid);
      }

      const comp = await adherenceService.getPatientComparison(user.id, rangeDays);
      setComparisons(comp);

      if (activePid) {
        const [ser, medAdh, missed, meds, scheds] = await Promise.all([
          adherenceService.getAdherenceSeries(activePid, rangeDays, user.id),
          adherenceService.getMedicineWiseAdherence(activePid, rangeDays, user.id),
          adherenceService.getMissedAndSkippedHistory(activePid, rangeDays, user.id),
          medicationService.getAll(activePid, user.id),
          scheduleService.getAllSchedules(activePid, user.id),
        ]);
        setSeries(ser);
        setMedWise(medAdh);
        setMissedLogs(missed);
        setForecasts(medicationService.calculateRefillForecasts(meds, scheds));
      } else {
        setSeries([]);
        setMedWise([]);
        setMissedLogs([]);
        setForecasts([]);
      }
    } finally {
      setLoading(false);
    }
  }, [user, filterPatientId, rangeDays]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const totalTaken = series.reduce((a, b) => a + b.taken, 0);
  const totalMissed = series.reduce((a, b) => a + b.missed, 0);
  const totalScheduled = series.reduce((a, b) => a + b.total, 0);
  const adherencePct = totalScheduled > 0 ? Math.round((totalTaken / totalScheduled) * 100) : 0;
  const missedPct = totalScheduled > 0 ? Math.round((totalMissed / totalScheduled) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Adherence & Stock Analytics</h1>
          <p className="text-base text-slate-600 dark:text-stone-400 mt-1">
            Real-time calculations derived strictly from persisted dose logs and stock records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 items-center">
          <select
            className="input-field py-2 min-h-[42px] w-48 font-bold"
            value={filterPatientId}
            onChange={(e) => setFilterPatientId(e.target.value)}
          >
            {patients.map((l) => (
              <option key={l.id} value={l.patient_id}>
                {l.patient?.full_name || 'Patient'}
              </option>
            ))}
          </select>

          <div className="flex rounded-xl border border-slate-300 dark:border-stone-700 overflow-hidden">
            {[
              { label: 'Daily', days: 1 as const },
              { label: 'Weekly (7d)', days: 7 as const },
              { label: 'Monthly (30d)', days: 30 as const },
            ].map((opt) => (
              <button
                key={opt.days}
                onClick={() => setRangeDays(opt.days)}
                className={`px-3.5 py-2 text-sm font-bold ${
                  rangeDays === opt.days
                    ? 'bg-teal-700 text-white'
                    : 'bg-white dark:bg-stone-900 text-slate-700 dark:text-stone-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Exact Formula KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="card">
          <p className="text-xs font-bold uppercase text-slate-500">Medication Adherence</p>
          <p className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
            {adherencePct}%
          </p>
          <p className="text-xs text-slate-500 mt-1">
            ({totalTaken} taken / {totalScheduled} scheduled) × 100
          </p>
        </div>

        <div className="card">
          <p className="text-xs font-bold uppercase text-slate-500">Missed Dose Rate</p>
          <p className="text-3xl font-extrabold text-rose-700 dark:text-rose-400 mt-1">
            {missedPct}%
          </p>
          <p className="text-xs text-slate-500 mt-1">
            ({totalMissed} missed / {totalScheduled} scheduled) × 100
          </p>
        </div>

        <div className="card">
          <p className="text-xs font-bold uppercase text-slate-500">Doses Confirmed</p>
          <p className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            {totalTaken}
          </p>
          <p className="text-xs text-slate-500 mt-1">Out of {totalScheduled} scheduled</p>
        </div>

        <div className="card">
          <p className="text-xs font-bold uppercase text-slate-500">Skipped / Missed Events</p>
          <p className="text-3xl font-extrabold text-amber-700 dark:text-amber-400 mt-1">
            {missedLogs.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">In selected period</p>
        </div>
      </div>

      {loading ? (
        <div className="card text-center py-12 text-slate-500">Calculating analytics...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <AdherenceChart
              data={series}
              title={`Dose Breakdown (${rangeDays === 1 ? 'Today' : `${rangeDays} Days`})`}
            />

            <div className="card">
              <h3 className="section-title mb-4">Adherence Trend (%)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 5, right: 15, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="percent"
                      name="Adherence %"
                      stroke="#0f766e"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Patient-wise comparison & Medicine-wise adherence */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card space-y-3">
              <h3 className="section-title">Patient-wise Comparison</h3>
              {comparisons.length === 0 ? (
                <p className="text-sm text-slate-500">No connected patients.</p>
              ) : (
                <div className="space-y-2.5">
                  {comparisons.map((c) => (
                    <div
                      key={c.patientId}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{c.patientName}</p>
                        <p className="text-xs text-slate-500">
                          {c.takenCount}/{c.totalScheduled} taken · {c.missedCount} missed ·{' '}
                          {c.skippedCount} skipped
                        </p>
                      </div>
                      <span className="text-lg font-extrabold text-teal-800 dark:text-teal-300">
                        {c.adherencePercent}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card space-y-3">
              <h3 className="section-title">Medicine-wise Adherence & Stock</h3>
              {medWise.length === 0 ? (
                <p className="text-sm text-slate-500">No medicines found.</p>
              ) : (
                <div className="space-y-2.5">
                  {medWise.map((m) => {
                    const fc = forecasts.find((f) => f.medication.id === m.medicationId);
                    return (
                      <div
                        key={m.medicationId}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {m.medicineName} ({m.dosage})
                          </p>
                          <p className="text-xs text-slate-500">
                            {m.taken}/{m.total} taken · Stock: {fc?.medication.quantity_remaining ?? 0}{' '}
                            units
                            {fc?.expectedRefillDate ? ` · Est. refill: ${fc.expectedRefillDate}` : ''}
                          </p>
                        </div>
                        <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                          {m.adherencePercent}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Missed / Skipped History */}
          <div className="card space-y-3">
            <h3 className="section-title">Missed & Skipped Dose History</h3>
            {missedLogs.length === 0 ? (
              <p className="text-sm text-slate-500">No missed or skipped doses in this period.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-stone-800">
                {missedLogs.map((log) => (
                  <div key={log.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {log.schedule?.medication?.medicine_name || 'Medicine'} (
                        {log.schedule?.medication?.prescribed_dosage})
                      </p>
                      <p className="text-xs text-slate-500">
                        Scheduled: {log.scheduled_for.split('T')[0]} at{' '}
                        {formatTime12h(log.schedule?.scheduled_time || '')}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-xl text-xs font-extrabold uppercase ${
                        log.status === 'missed'
                          ? 'bg-rose-100 text-rose-900'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
