import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { medicationService } from './medicationService';
import type { Medication } from '@/types';

export function useMedications() {
  const { user } = useAuth();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await medicationService.getAll(user.id);
      setMedications(data);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addMedication = async (med: Partial<Medication>) => {
    if (!user) return;
    await medicationService.create(user.id, med);
    await refresh();
  };

  const updateMedication = async (id: string, updates: Partial<Medication>) => {
    await medicationService.update(id, updates);
    await refresh();
  };

  const removeMedication = async (id: string) => {
    await medicationService.remove(id);
    await refresh();
  };

  return { medications, loading, refresh, addMedication, updateMedication, removeMedication };
}
