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
<<<<<<< HEAD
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
=======
    <div className="card-hover group">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl bg-medicare/10 flex items-center justify-center text-2xl">
            {formEmoji[medication.form] || '💊'}
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-white">
              {medication.medicine_name}
            </h3>
            {medication.generic_name && (
              <p className="text-xs text-gray-400 mt-0.5">{medication.generic_name}</p>
            )}
            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
              {medication.prescribed_dosage} · {medication.form}
            </p>
            {medication.instructions && (
              <p className="text-xs text-gray-400 mt-1 italic">📝 {medication.instructions}</p>
>>>>>>> origin/production
            )}
          </div>
        </div>

<<<<<<< HEAD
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
=======
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => onEdit(medication)}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500"
          >
            <Edit size={16} />
          </button>
          <button
            onClick={() => onDelete(medication.id)}
            className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-500 hover:text-red-500"
          >
            <Trash2 size={16} />
>>>>>>> origin/production
          </button>
        </div>
      </div>

<<<<<<< HEAD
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
=======
      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="text-xs text-gray-400">Stock:</div>
          <div className={`text-sm font-medium ${isLowStock ? 'text-red-500' : 'text-green-600 dark:text-green-400'}`}>
            {medication.quantity_remaining} remaining
          </div>
        </div>
        {isLowStock && (
          <div className="flex items-center gap-1 text-amber-500 text-xs">
            <AlertTriangle size={14} />
            Low stock
          </div>
>>>>>>> origin/production
        )}
      </div>
    </div>
  );
}
