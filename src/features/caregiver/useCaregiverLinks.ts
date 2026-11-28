import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { caregiverService } from './caregiverService';
import type { CaregiverLink, CaregiverPermissionLevel } from '@/types';

export function useCaregiverLinks() {
  const { user, profile } = useAuth();
  const [links, setLinks] = useState<CaregiverLink[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await caregiverService.getLinks(user.id);
      setLinks(data);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
    const onUpdated = () => refresh();
    window.addEventListener('medicare:data-updated', onUpdated);
    return () => window.removeEventListener('medicare:data-updated', onUpdated);
  }, [refresh]);

  const connectCaregiverByCode = async (
    caregiverCode: string,
    permissionLevel: CaregiverPermissionLevel = 'primary'
  ) => {
    if (!user) return;
    await caregiverService.requestCaregiverByCode(user.id, caregiverCode, permissionLevel);
    await refresh();
  };

  const requestPatientById = async (
    patientId: string,
    permissionLevel: CaregiverPermissionLevel = 'secondary'
  ) => {
    if (!user) return;
    await caregiverService.requestPatientConnection(
      user.id,
      patientId,
      profile?.full_name || 'Caregiver',
      permissionLevel
    );
    await refresh();
  };

  const respondToRequest = async (
    linkId: string,
    decision: 'approved' | 'rejected',
    permissionLevel?: CaregiverPermissionLevel
  ) => {
    if (!user) return;
    await caregiverService.respondToRequest(linkId, user.id, decision, permissionLevel);
    await refresh();
  };

  const updatePermission = async (linkId: string, level: CaregiverPermissionLevel) => {
    if (!user) return;
    await caregiverService.updatePermissionLevel(linkId, user.id, level);
    await refresh();
  };

  const removeLink = async (linkId: string) => {
    await caregiverService.removeLink(linkId);
    await refresh();
  };

  return {
    links,
    loading,
    refresh,
    connectCaregiverByCode,
    requestPatientById,
    respondToRequest,
    updatePermission,
    removeLink,
  };
}
