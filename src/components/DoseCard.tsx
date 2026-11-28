import React from 'react';
<<<<<<< HEAD
import { Check, X, Clock, AlertCircle, Undo2, Utensils } from 'lucide-react';
import { isSameDayDose } from '@/features/scheduling/scheduleService';
=======
import { Check, X, Clock, AlertCircle } from 'lucide-react';
>>>>>>> origin/production
import type { DoseLog, MedicationSchedule, Medication } from '@/types';

interface DoseCardProps {
  dose: DoseLog;
  schedule: MedicationSchedule;
  medication: Medication;
  onMarkTaken: (doseId: string) => void;
  onMarkSkipped: (doseId: string) => void;
<<<<<<< HEAD
  onUndo?: (doseId: string) => void;
}

const statusConfig = {
  pending: {
    border: 'border-l-teal-600 dark:border-l-teal-400',
    badge: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-900/30 dark:text-teal-200 dark:border-teal-800',
    icon: Clock,
    label: 'Due Today',
  },
  taken: {
    border: 'border-l-emerald-600 dark:border-l-emerald-400',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-200 dark:border-emerald-800',
    icon: Check,
    label: 'Taken',
  },
  skipped: {
    border: 'border-l-amber-500 dark:border-l-amber-400',
    badge: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-200 dark:border-amber-800',
    icon: X,
    label: 'Skipped',
  },
  missed: {
    border: 'border-l-rose-600 dark:border-l-rose-400',
    badge: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-900/30 dark:text-rose-200 dark:border-rose-800',
    icon: AlertCircle,
    label: 'Missed',
  },
};

export default function DoseCard({
  dose,
  schedule,
  medication,
  onMarkTaken,
  onMarkSkipped,
  onUndo,
}: DoseCardProps) {
  const config = statusConfig[dose.status] || statusConfig.pending;
  const StatusIcon = config.icon;
  const canUndo = Boolean(
    onUndo && (dose.status === 'taken' || dose.status === 'skipped') && isSameDayDose(dose)
  );

  return (
    <div className={`card border-l-4 ${config.border} transition-all`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-900/30 border border-teal-100 dark:border-teal-800 flex items-center justify-center text-2xl shrink-0">
            💊
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-bold text-lg text-stone-900 dark:text-stone-50">
                {medication.medicine_name}
              </h4>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-stone-700 text-stone-700 dark:text-stone-200">
                {medication.prescribed_dosage}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600 dark:text-stone-300 mt-1">
              <span className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-300">
                <Clock size={15} />
                {schedule.scheduled_time}
              </span>
              {schedule.meal_relation && schedule.meal_relation !== 'any' && (
                <span className="inline-flex items-center gap-1 capitalize text-stone-500 dark:text-stone-400">
                  <Utensils size={14} />
                  {schedule.meal_relation.replace(/_/g, ' ')}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-center">
=======
}

const statusConfig = {
  pending: { color: 'border-l-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20', icon: Clock, label: 'Pending' },
  taken: { color: 'border-l-green-400', bg: 'bg-green-50 dark:bg-green-900/20', icon: Check, label: 'Taken' },
  skipped: { color: 'border-l-yellow-400', bg: 'bg-yellow-50 dark:bg-yellow-900/20', icon: X, label: 'Skipped' },
  missed: { color: 'border-l-red-400', bg: 'bg-red-50 dark:bg-red-900/20', icon: AlertCircle, label: 'Missed' },
};

export default function DoseCard({ dose, schedule, medication, onMarkTaken, onMarkSkipped }: DoseCardProps) {
  const config = statusConfig[dose.status] || statusConfig.pending;
  const StatusIcon = config.icon;
  const time = schedule.scheduled_time;

  return (
    <div className={`card border-l-4 ${config.color}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="text-2xl">💊</div>
          <div>
            <h4 className="font-semibold text-gray-900 dark:text-white">
              {medication.medicine_name}
            </h4>
            <p className="text-sm text-gray-500">
              {medication.prescribed_dosage} · {time}
            </p>
            {schedule.meal_relation && schedule.meal_relation !== 'any' && (
              <p className="text-xs text-gray-400 mt-0.5">
                {schedule.meal_relation.replace(/_/g, ' ')}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
>>>>>>> origin/production
          {dose.status === 'pending' ? (
            <>
              <button
                onClick={() => onMarkTaken(dose.id)}
<<<<<<< HEAD
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm transition-all active:scale-[0.98]"
                title="Mark as taken"
              >
                <Check size={18} />
                Taken
              </button>
              <button
                onClick={() => onMarkSkipped(dose.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/40 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-semibold text-sm transition-all active:scale-[0.98]"
                title="Skip dose"
              >
                <X size={18} />
                Skip
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <div className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-semibold ${config.badge}`}>
                <StatusIcon size={15} />
                <span>{config.label}</span>
                {dose.marked_at && (
                  <span className="opacity-75 font-normal">
                    · {new Date(dose.marked_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>

              {canUndo && onUndo && (
                <button
                  onClick={() => onUndo(dose.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-sm font-semibold transition-all active:scale-[0.98]"
                  title="Undo this dose (available today only)"
                >
                  <Undo2 size={15} />
                  Undo
                </button>
=======
                className="p-2 rounded-xl bg-green-100 hover:bg-green-200 dark:bg-green-900/30 dark:hover:bg-green-900/50 text-green-600 transition-colors"
                title="Mark as taken"
              >
                <Check size={20} />
              </button>
              <button
                onClick={() => onMarkSkipped(dose.id)}
                className="p-2 rounded-xl bg-yellow-100 hover:bg-yellow-200 dark:bg-yellow-900/30 dark:hover:bg-yellow-900/50 text-yellow-600 transition-colors"
                title="Skip dose"
              >
                <X size={20} />
              </button>
            </>
          ) : (
            <div className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium ${config.bg}`}>
              <StatusIcon size={14} />
              {config.label}
              {dose.marked_at && (
                <span className="text-gray-400 ml-1">
                  · {new Date(dose.marked_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
>>>>>>> origin/production
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
