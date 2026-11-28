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
            )}
          </div>
        </div>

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
          </button>
        </div>
      </div>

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
        )}
      </div>
    </div>
  );
}
