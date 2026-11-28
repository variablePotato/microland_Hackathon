import React from 'react';
import { Edit, Trash2, AlertTriangle } from 'lucide-react';
import type { Medication } from '@/types';

interface MedicineCardProps {
  medication: Medication;
  onEdit: (med: Medication) => void;
  onDelete: (id: string) => void;
}

const formEmoji: Record<string, string> = {
  tablet: '💊',
  capsule: '💊',
  syrup: '🧴',
  injection: '💉',
  drops: '💧',
  inhaler: '🫁',
  other: '💊',
};

export default function MedicineCard({ medication, onEdit, onDelete }: MedicineCardProps) {
  const isLowStock = medication.quantity_remaining <= medication.refill_threshold;

  return (
    <div className="card-hover space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-2xl shrink-0">
            {formEmoji[medication.form] || '💊'}
          </div>
          <div>
            <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">
              {medication.medicine_name}
            </h3>
            {medication.generic_name && (
              <p className="text-xs text-slate-500 dark:text-stone-400">{medication.generic_name}</p>
            )}
            <p className="text-sm font-bold text-slate-700 dark:text-stone-200 mt-1">
              {medication.prescribed_dosage} · {medication.form}
            </p>
            {medication.instructions && (
              <p className="text-xs text-slate-600 dark:text-stone-300 mt-1">
                {medication.instructions}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onEdit(medication)}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-stone-800 text-slate-600 dark:text-stone-300"
            title="Edit medicine"
          >
            <Edit size={18} />
          </button>
          <button
            onClick={() => onDelete(medication.id)}
            className="p-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-600 hover:text-rose-700"
            title="Remove medicine"
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100 dark:border-stone-800 flex items-center justify-between text-sm">
        <span className="text-slate-600 dark:text-stone-400 font-semibold">
          Stock:{' '}
          <strong className={isLowStock ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>
            {medication.quantity_remaining} units
          </strong>
        </span>
        {isLowStock && (
          <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 text-xs font-extrabold">
            <AlertTriangle size={14} /> Low stock
          </span>
        )}
      </div>
    </div>
  );
}
