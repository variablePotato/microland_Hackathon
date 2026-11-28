import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { adherenceService } from './adherenceService';
import type { AdherenceData } from '@/types';

export function useAdherence() {
  const { user } = useAuth();
  const [weeklyData, setWeeklyData] = useState<AdherenceData[]>([]);
  const [overallRate, setOverallRate] = useState(0);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [weekly, overall] = await Promise.all([
        adherenceService.getWeeklyAdherence(user.id),
        adherenceService.getOverallAdherence(user.id),
      ]);
      setWeeklyData(weekly);
      setOverallRate(overall);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { weeklyData, overallRate, loading, refresh };
}
