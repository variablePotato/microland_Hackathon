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
    loadDoses();
  };

  const handleMarkSkipped = async (id: string) => {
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
    </div>
  );
}
