import React from 'react';
import { Check, X, Clock, AlertCircle } from 'lucide-react';
import type { DoseLog, MedicationSchedule, Medication } from '@/types';

interface DoseCardProps {
  dose: DoseLog;
  schedule: MedicationSchedule;
  medication: Medication;
  onMarkTaken: (doseId: string) => void;
  onMarkSkipped: (doseId: string) => void;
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
          {dose.status === 'pending' ? (
            <>
              <button
                onClick={() => onMarkTaken(dose.id)}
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
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
