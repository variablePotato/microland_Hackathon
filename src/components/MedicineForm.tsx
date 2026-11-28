import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { Medication, MedicationSchedule } from '@/types';

export interface MedicineFormSubmitData extends Partial<Medication> {
  scheduled_time?: string;
  meal_relation?: MedicationSchedule['meal_relation'];
}

interface MedicineFormProps {
  medication?: Medication | null;
  onSubmit: (data: MedicineFormSubmitData) => void;
  onClose: () => void;
}

export default function MedicineForm({ medication, onSubmit, onClose }: MedicineFormProps) {
  const [formData, setFormData] = useState({
    medicine_name: '',
    generic_name: '',
    prescribed_dosage: '',
    form: 'tablet' as Medication['form'],
    quantity_remaining: 30,
    refill_threshold: 5,
    instructions: '',
    prescribed_by: '',
    scheduled_time: '09:00',
    meal_relation: 'after_meal' as MedicationSchedule['meal_relation'],
  });

  useEffect(() => {
    if (medication) {
      setFormData({
        medicine_name: medication.medicine_name,
        generic_name: medication.generic_name || '',
        prescribed_dosage: medication.prescribed_dosage,
        form: medication.form,
        quantity_remaining: medication.quantity_remaining,
        refill_threshold: medication.refill_threshold,
        instructions: medication.instructions || '',
        prescribed_by: medication.prescribed_by || '',
        scheduled_time: '09:00',
        meal_relation: 'after_meal',
      });
    }
  }, [medication]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {medication ? 'Edit Medicine' : 'Add Medicine'}
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Medicine Name *
            </label>
            <input
              type="text"
              required
              className="input-field"
              value={formData.medicine_name}
              onChange={e => setFormData(d => ({ ...d, medicine_name: e.target.value }))}
              placeholder="e.g., Metformin"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Generic Name
            </label>
            <input
              type="text"
              className="input-field"
              value={formData.generic_name}
              onChange={e => setFormData(d => ({ ...d, generic_name: e.target.value }))}
              placeholder="e.g., Metformin Hydrochloride"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Dosage *
              </label>
              <input
                type="text"
                required
                className="input-field"
                value={formData.prescribed_dosage}
                onChange={e => setFormData(d => ({ ...d, prescribed_dosage: e.target.value }))}
                placeholder="e.g., 500mg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Form
              </label>
              <select
                className="input-field"
                value={formData.form}
                onChange={e => setFormData(d => ({ ...d, form: e.target.value as Medication['form'] }))}
              >
                <option value="tablet">Tablet</option>
                <option value="capsule">Capsule</option>
                <option value="syrup">Syrup</option>
                <option value="injection">Injection</option>
                <option value="drops">Drops</option>
                <option value="inhaler">Inhaler</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Quantity Remaining
              </label>
              <input
                type="number"
                min="0"
                className="input-field"
                value={formData.quantity_remaining}
                onChange={e => setFormData(d => ({ ...d, quantity_remaining: parseInt(e.target.value) || 0 }))}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Refill Alert At
              </label>
              <input
                type="number"
                min="0"
                className="input-field"
                value={formData.refill_threshold}
                onChange={e => setFormData(d => ({ ...d, refill_threshold: parseInt(e.target.value) || 5 }))}
              />
            </div>
          </div>

          {!medication && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Daily Reminder Time
                </label>
                <input
                  type="time"
                  className="input-field"
                  value={formData.scheduled_time}
                  onChange={e => setFormData(d => ({ ...d, scheduled_time: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Meal Timing
                </label>
                <select
                  className="input-field"
                  value={formData.meal_relation}
                  onChange={e => setFormData(d => ({ ...d, meal_relation: e.target.value as MedicationSchedule['meal_relation'] }))}
                >
                  <option value="before_meal">Before meal</option>
                  <option value="with_meal">With meal</option>
                  <option value="after_meal">After meal</option>
                  <option value="empty_stomach">Empty stomach</option>
                  <option value="any">Any time</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Special Instructions
            </label>
            <textarea
              className="input-field"
              rows={2}
              value={formData.instructions}
              onChange={e => setFormData(d => ({ ...d, instructions: e.target.value }))}
              placeholder="e.g., Take after meals"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Prescribed By
            </label>
            <input
              type="text"
              className="input-field"
              value={formData.prescribed_by}
              onChange={e => setFormData(d => ({ ...d, prescribed_by: e.target.value }))}
              placeholder="e.g., Dr. Sharma"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1">
              {medication ? 'Update Medicine' : 'Add Medicine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
