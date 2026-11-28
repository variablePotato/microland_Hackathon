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
    loadData();
  };

  return (
    <div className="space-y-6">
      <div>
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
      </div>
    </div>
  );
}
