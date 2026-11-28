<<<<<<< HEAD
import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { medicationService } from '@/features/medication/medicationService';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { caregiverService } from '@/features/caregiver/caregiverService';
import type { RefillForecast, RefillHistoryEntry } from '@/types';
import { AlertTriangle, PackagePlus, Calendar, History } from 'lucide-react';

export default function Refills() {
  const { user, selectedPatientId } = useAuth();
  const [forecasts, setForecasts] = useState<RefillForecast[]>([]);
  const [history, setHistory] = useState<RefillHistoryEntry[]>([]);
  const [canWrite, setCanWrite] = useState(true);
  const [refillAmounts, setRefillAmounts] = useState<Record<string, number>>({});
  const [statusMsg, setStatusMsg] = useState('');

  const loadData = useCallback(async () => {
    if (!user || !selectedPatientId) {
      setForecasts([]);
      setHistory([]);
      return;
    }
    const [meds, scheds, hist, writeOk] = await Promise.all([
      medicationService.getAll(selectedPatientId, user.id),
      scheduleService.getAllSchedules(selectedPatientId, user.id),
      medicationService.getRefillHistory(selectedPatientId),
      caregiverService.isAuthorizedForPatient(user.id, selectedPatientId, true),
    ]);
    setForecasts(medicationService.calculateRefillForecasts(meds, scheds));
    setHistory(hist);
    setCanWrite(writeOk);
  }, [user, selectedPatientId]);

  useEffect(() => {
    loadData();
    const onUpdated = () => loadData();
    window.addEventListener('medicare:data-updated', onUpdated);
    return () => window.removeEventListener('medicare:data-updated', onUpdated);
  }, [loadData]);

  const handleMarkRefilled = async (forecast: RefillForecast) => {
    if (!user) return;
    const added = refillAmounts[forecast.medication.id] ?? 30;
    await medicationService.recordRefill({
      medication: forecast.medication,
      addedStock: added,
      recordedBy: user.id,
      notes: 'Caregiver refill logged',
    });
    setStatusMsg(`Refilled ${forecast.medication.medicine_name} (+${added} units).`);
=======
import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { medicationService } from '@/features/medication/medicationService';
import type { Medication } from '@/types';
import { AlertTriangle, PackagePlus, ShoppingCart } from 'lucide-react';

export default function Refills() {
  const { user } = useAuth();
  const [meds, setMeds] = useState<Medication[]>([]);

  const loadData = async () => {
    if (!user) return;
    const data = await medicationService.getAll(user.id);
    setMeds(data);
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleRefill = async (med: Medication) => {
    await medicationService.update(med.id, {
      quantity_remaining: med.quantity_remaining + 30,
    });
>>>>>>> origin/production
    loadData();
  };

  return (
    <div className="space-y-6">
      <div>
<<<<<<< HEAD
        <h1 className="page-title">Refill Management & Stock Forecast</h1>
        <p className="text-base text-slate-600 dark:text-stone-400 mt-1">
          Remaining Stock = Previous Stock + Added Stock − Consumed Quantity. Low-stock alerts trigger automatically.
        </p>
      </div>

      {statusMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 text-emerald-900 dark:text-emerald-100 font-bold">
          {statusMsg}
        </div>
      )}

      {!selectedPatientId ? (
        <div className="card text-center py-12 text-slate-500">
          Select a patient to manage their medicine stock and refills.
        </div>
      ) : forecasts.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">
          No active medications for this patient.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {forecasts.map((fc) => {
            const med = fc.medication;
            const addQty = refillAmounts[med.id] ?? 30;
            return (
              <div
                key={med.id}
                className={`card space-y-4 border-2 ${
                  fc.isLowStock
                    ? 'border-rose-400 dark:border-rose-700'
                    : 'border-slate-200 dark:border-stone-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-xl text-slate-900 dark:text-white">
                      {med.medicine_name}
                    </h3>
                    <p className="text-sm font-semibold text-slate-600 dark:text-stone-400">
                      {med.prescribed_dosage} · {med.form}
                    </p>
                  </div>
                  {fc.isLowStock && (
                    <span className="px-2.5 py-1 bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200 rounded-xl text-xs font-extrabold flex items-center gap-1">
                      <AlertTriangle size={14} /> Low Stock
                    </span>
                  )}
                </div>

                <div className="p-3.5 bg-slate-50 dark:bg-stone-800 rounded-xl space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-stone-400">Current Stock:</span>
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      {med.quantity_remaining} units
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-stone-400">Daily Consumption:</span>
                    <span className="font-bold">{fc.dailyConsumption} / day</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-stone-400">Days Remaining:</span>
                    <span className="font-bold">
                      {fc.daysRemaining !== null ? `${fc.daysRemaining} days` : 'As needed'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-stone-400">Expected Refill Date:</span>
                    <span className="font-bold inline-flex items-center gap-1">
                      <Calendar size={14} />
                      {fc.expectedRefillDate || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-stone-400">Alert Threshold:</span>
                    <span className="font-bold">{med.refill_threshold} units</span>
                  </div>
                </div>

                {canWrite && (
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      className="input-field w-24 text-center font-bold"
                      value={addQty}
                      onChange={(e) =>
                        setRefillAmounts((prev) => ({
                          ...prev,
                          [med.id]: Math.max(1, parseInt(e.target.value, 10) || 1),
                        }))
                      }
                      aria-label="Refill quantity"
                    />
                    <button
                      onClick={() => handleMarkRefilled(fc)}
                      className="btn-primary flex-1 flex items-center justify-center gap-2 text-sm"
                    >
                      <PackagePlus size={18} />
                      Mark as Refilled
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Refill History */}
      <div className="card space-y-3">
        <h2 className="section-title flex items-center gap-2">
          <History size={20} className="text-teal-700" /> Refill History
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">No refills recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-stone-800">
            {history.map((entry) => (
              <div key={entry.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {entry.medication?.medicine_name || 'Medicine'} (+{entry.added_stock} units)
                  </p>
                  <p className="text-xs text-slate-500">
                    {entry.previous_stock} → {entry.new_stock} units ·{' '}
                    {new Date(entry.created_at).toLocaleString()}
                  </p>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900">
                  Refilled
                </span>
              </div>
            ))}
          </div>
        )}
=======
        <h1 className="page-title">Refill Management & Stock</h1>
        <p className="text-sm text-gray-500 mt-1">Keep track of remaining doses and replenish prescriptions timely.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {meds.map(med => {
          const isLow = med.quantity_remaining <= med.refill_threshold;
          return (
            <div key={med.id} className="card space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-lg text-gray-900 dark:text-white">
                    {med.medicine_name}
                  </h3>
                  <p className="text-sm text-gray-500">{med.prescribed_dosage}</p>
                </div>
                {isLow && (
                  <span className="px-2.5 py-1 bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 rounded-full text-xs font-semibold flex items-center gap-1">
                    <AlertTriangle size={12} /> Low Stock
                  </span>
                )}
              </div>

              <div className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-xl space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Quantity Remaining:</span>
                  <span className="font-bold text-gray-800 dark:text-gray-200">{med.quantity_remaining} units</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Alert Threshold:</span>
                  <span>{med.refill_threshold} units</span>
                </div>
              </div>

              <button
                onClick={() => handleRefill(med)}
                className="btn-primary w-full flex items-center justify-center gap-2 py-2 text-sm"
              >
                <PackagePlus size={16} />
                Add +30 Pills (Refilled)
              </button>
            </div>
          );
        })}
>>>>>>> origin/production
      </div>
    </div>
  );
}
