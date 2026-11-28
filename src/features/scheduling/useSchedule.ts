import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { scheduleService } from './scheduleService';
import type { DoseLog, MedicationSchedule } from '@/types';

export function useSchedule() {
  const { user } = useAuth();
  const [todayDoses, setTodayDoses] = useState<DoseLog[]>([]);
  const [schedules, setSchedules] = useState<MedicationSchedule[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [doses, scheds] = await Promise.all([
        scheduleService.getTodayDoses(user.id),
        scheduleService.getAllSchedules(user.id),
      ]);
      setTodayDoses(doses);
      setSchedules(scheds);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const markTaken = async (doseId: string) => {
    await scheduleService.markDose(doseId, 'taken');
    await refresh();
  };

  const markSkipped = async (doseId: string) => {
    await scheduleService.markDose(doseId, 'skipped');
    await refresh();
  };

  return { todayDoses, schedules, loading, refresh, markTaken, markSkipped };
}
