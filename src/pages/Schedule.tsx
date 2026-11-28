<<<<<<< HEAD
import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { scheduleService, isSameDayDose } from '@/features/scheduling/scheduleService';
import { medicationService } from '@/features/medication/medicationService';
import { notificationService, REMINDER_INTERVAL_MINUTES } from '@/services/notifications';
import { formatTime12h, getTimeSlot, TIME_SLOT_LABELS } from '@/utils/id';
import type { DoseLog, Medication, MedicationSchedule, TimeSlot } from '@/types';
import {
  Check,
  Clock,
  X,
  AlertCircle,
  Undo2,
  Utensils,
  Plus,
  Sunrise,
  Sun,
  Sunset,
  Moon,
} from 'lucide-react';

const SLOT_ORDER: TimeSlot[] = ['morning', 'afternoon', 'evening', 'night'];
const SLOT_ICONS: Record<TimeSlot, React.ReactNode> = {
  morning: <Sunrise size={20} className="text-amber-600" />,
  afternoon: <Sun size={20} className="text-amber-500" />,
  evening: <Sunset size={20} className="text-teal-700" />,
  night: <Moon size={20} className="text-slate-700 dark:text-stone-300" />,
};

export default function Schedule() {
  const { user, profile, selectedPatientId } = useAuth();
  const isCaregiver = profile?.role === 'caregiver';
  const targetPatientId = isCaregiver ? selectedPatientId : user?.id || null;

  const [doses, setDoses] = useState<DoseLog[]>([]);
  const [meds, setMeds] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newMedId, setNewMedId] = useState('');
  const [newTime, setNewTime] = useState('08:30');
  const [newMeal, setNewMeal] = useState<MedicationSchedule['meal_relation']>('after_meal');
  const [newFreq, setNewFreq] = useState<MedicationSchedule['frequency']>('daily');

  const loadDoses = useCallback(async () => {
    if (!user || !targetPatientId) {
      setDoses([]);
      setLoading(false);
      return;
    }
    try {
      const [data, medList] = await Promise.all([
        scheduleService.getTodayDoses(targetPatientId, isCaregiver ? null : profile, user.id),
        medicationService.getAll(targetPatientId, user.id),
      ]);
      setDoses(data);
      setMeds(medList);
      if (medList.length > 0 && !newMedId) {
        setNewMedId(medList[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [user, targetPatientId, isCaregiver, profile, newMedId]);

  useEffect(() => {
    loadDoses();
    const onUpdated = () => loadDoses();
    window.addEventListener('medicare:data-updated', onUpdated);
    return () => window.removeEventListener('medicare:data-updated', onUpdated);
  }, [loadDoses]);

  const handleMarkTaken = async (id: string) => {
    await scheduleService.markDose(id, 'taken', {
      source: isCaregiver ? 'caregiver' : 'manual',
      patientName: profile?.full_name,
    });
=======
import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { scheduleService } from '@/features/scheduling/scheduleService';
import DoseCard from '@/components/DoseCard';
import type { DoseLog } from '@/types';

export default function Schedule() {
  const { user } = useAuth();
  const [doses, setDoses] = useState<DoseLog[]>([]);

  const loadDoses = async () => {
    if (!user) return;
    const data = await scheduleService.getTodayDoses(user.id);
    setDoses(data);
  };

  useEffect(() => {
    loadDoses();
  }, [user]);

  const handleMarkTaken = async (id: string) => {
    setDoses(prev =>
      prev.map(d => d.id === id ? { ...d, status: 'taken', marked_at: new Date().toISOString() } : d)
    );
    await scheduleService.markDose(id, 'taken');
>>>>>>> origin/production
    loadDoses();
  };

  const handleMarkSkipped = async (id: string) => {
<<<<<<< HEAD
    await scheduleService.markDose(id, 'skipped', {
      source: isCaregiver ? 'caregiver' : 'manual',
      patientName: profile?.full_name,
    });
    loadDoses();
  };

  const handleRemindLater = async (id: string) => {
    await notificationService.snoozeDose(id, REMINDER_INTERVAL_MINUTES);
    loadDoses();
  };

  const handleUndo = async (id: string) => {
    await scheduleService.undoDose(id);
    loadDoses();
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newMedId) return;
    await scheduleService.createSchedule(
      {
        medication_id: newMedId,
        scheduled_time: newTime,
        meal_relation: newMeal,
        frequency: newFreq,
      },
      user.id
    );
    setShowAdd(false);
    loadDoses();
  };

  const takenCount = doses.filter((d) => d.status === 'taken').length;
  const missedOrSkippedCount = doses.filter(
    (d) => d.status === 'missed' || d.status === 'skipped'
  ).length;
  const remainingCount = doses.filter((d) => d.status === 'pending').length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-teal-700 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Daily Medicine Schedule</h1>
          <p className="text-base text-slate-600 dark:text-stone-400 mt-1">
            Chronological schedule grouped by Morning, Afternoon, Evening, and Night.
          </p>
        </div>

        {isCaregiver && targetPatientId && meds.length > 0 && (
          <button
            onClick={() => setShowAdd(true)}
            className="btn-primary flex items-center gap-2 self-start"
          >
            <Plus size={20} /> Add Schedule Dose
          </button>
        )}
      </div>

      {/* Clear 3-Status Legend & Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="card border-l-4 border-l-emerald-700 flex items-center justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              TAKEN
            </p>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{takenCount}</p>
          </div>
          <Check size={26} className="text-emerald-700" />
        </div>
        <div className="card border-l-4 border-l-amber-600 flex items-center justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              REMAINING / UPCOMING
            </p>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{remainingCount}</p>
          </div>
          <Clock size={26} className="text-amber-600" />
        </div>
        <div className="card border-l-4 border-l-rose-700 flex items-center justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-rose-800 dark:text-rose-300">
              NOT TAKEN / MISSED
            </p>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {missedOrSkippedCount}
            </p>
          </div>
          <AlertCircle size={26} className="text-rose-700" />
        </div>
      </div>

      {!targetPatientId ? (
        <div className="card text-center py-12 text-slate-600">
          Select or connect a patient in My Patients to view their medication schedule.
        </div>
      ) : doses.length === 0 ? (
        <div className="card text-center py-12 text-slate-600">
          No scheduled doses found for today.
        </div>
      ) : (
        <div className="space-y-6">
          {SLOT_ORDER.map((slot) => {
            const slotDoses = doses.filter(
              (d) => d.schedule && getTimeSlot(d.schedule.scheduled_time) === slot
            );
            if (slotDoses.length === 0) return null;
            const info = TIME_SLOT_LABELS[slot];

            return (
              <section key={slot} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="section-title flex items-center gap-2">
                    {SLOT_ICONS[slot]}
                    <span>{info.label}</span>
                  </h2>
                  <span className="text-xs font-bold text-slate-500">{info.range}</span>
                </div>

                <div className="space-y-3">
                  {slotDoses.map((dose) => {
                    const med = dose.schedule?.medication;
                    const sched = dose.schedule;
                    if (!med || !sched) return null;

                    const isTaken = dose.status === 'taken';
                    const isMissed = dose.status === 'missed';
                    const isSkipped = dose.status === 'skipped';
                    const isPending = dose.status === 'pending';

                    const borderClass = isTaken
                      ? 'border-l-emerald-700'
                      : isMissed
                      ? 'border-l-rose-700'
                      : isSkipped
                      ? 'border-l-amber-600'
                      : 'border-l-amber-500';

                    const statusBadge = isTaken
                      ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                      : isMissed
                      ? 'bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200'
                      : isSkipped
                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                      : 'bg-amber-50 text-amber-900 border border-amber-300 dark:bg-amber-950/30 dark:text-amber-200';

                    const statusLabel = isTaken
                      ? 'TAKEN'
                      : isMissed
                      ? 'NOT TAKEN / MISSED'
                      : isSkipped
                      ? 'SKIPPED'
                      : 'REMAINING / UPCOMING';

                    return (
                      <div
                        key={dose.id}
                        className={`card border-l-4 ${borderClass} flex flex-col lg:flex-row lg:items-center justify-between gap-4`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-lg font-extrabold text-teal-800 dark:text-teal-300">
                              {formatTime12h(sched.scheduled_time)}
                            </span>
                            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                              {med.medicine_name}
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-stone-800 text-sm font-bold text-slate-800 dark:text-stone-200">
                              {med.prescribed_dosage}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600 dark:text-stone-300">
                            {sched.meal_relation && sched.meal_relation !== 'any' && (
                              <span className="inline-flex items-center gap-1 capitalize font-semibold">
                                <Utensils size={14} />
                                {sched.meal_relation.replace(/_/g, ' ')}
                              </span>
                            )}
                            {dose.marked_at && (
                              <span className="font-semibold">
                                Confirmed at{' '}
                                {new Date(dose.marked_at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {isPending ? (
                            <>
                              <button
                                onClick={() => handleMarkTaken(dose.id)}
                                className="btn-success text-sm py-2.5 px-4 flex items-center gap-1.5"
                              >
                                <Check size={18} /> Mark as Taken
                              </button>
                              {!isCaregiver && (
                                <button
                                  onClick={() => handleRemindLater(dose.id)}
                                  className="btn-secondary text-sm py-2.5 px-3.5 flex items-center gap-1.5"
                                >
                                  <Clock size={16} /> Remind 30m
                                </button>
                              )}
                              <button
                                onClick={() => handleMarkSkipped(dose.id)}
                                className="btn-warning text-sm py-2.5 px-3.5 flex items-center gap-1.5"
                              >
                                <X size={16} /> Skip
                              </button>
                            </>
                          ) : (
                            <>
                              <span className={`px-3.5 py-2 rounded-xl text-xs font-extrabold ${statusBadge}`}>
                                {statusLabel}
                              </span>
                              {(isTaken || isSkipped) && isSameDayDose(dose) && (
                                <button
                                  onClick={() => handleUndo(dose.id)}
                                  className="btn-secondary text-sm py-2 px-3 flex items-center gap-1.5"
                                >
                                  <Undo2 size={15} /> Undo
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-700 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold">Add Medication Schedule</h2>
              <button onClick={() => setShowAdd(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddSchedule} className="space-y-3">
              <div>
                <label className="block text-sm font-bold mb-1">Medicine</label>
                <select
                  className="input-field"
                  value={newMedId}
                  onChange={(e) => setNewMedId(e.target.value)}
                >
                  {meds.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.medicine_name} ({m.prescribed_dosage})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Scheduled Time</label>
                <input
                  type="time"
                  required
                  className="input-field"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Meal Relation</label>
                <select
                  className="input-field"
                  value={newMeal}
                  onChange={(e) => setNewMeal(e.target.value as any)}
                >
                  <option value="before_meal">Before Food</option>
                  <option value="after_meal">After Food</option>
                  <option value="with_meal">With Meal</option>
                  <option value="empty_stomach">Empty Stomach</option>
                  <option value="any">Anytime</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Frequency</label>
                <select
                  className="input-field"
                  value={newFreq}
                  onChange={(e) => setNewFreq(e.target.value as any)}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div className="flex gap-2.5 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary flex-1">
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
=======
    setDoses(prev =>
      prev.map(d => d.id === id ? { ...d, status: 'skipped', marked_at: new Date().toISOString() } : d)
    );
    await scheduleService.markDose(id, 'skipped');
    loadDoses();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Medication Schedule</h1>
        <p className="text-sm text-gray-500 mt-1">Review dosage timings and mark medications as taken or skipped.</p>
      </div>

      <div className="space-y-3">
        {doses.map(dose => (
          dose.schedule && dose.schedule.medication ? (
            <DoseCard
              key={dose.id}
              dose={dose}
              schedule={dose.schedule}
              medication={dose.schedule.medication}
              onMarkTaken={handleMarkTaken}
              onMarkSkipped={handleMarkSkipped}
            />
          ) : null
        ))}
      </div>
>>>>>>> origin/production
    </div>
  );
}
