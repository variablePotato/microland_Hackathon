import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { caregiverService } from './caregiverService';
<<<<<<< HEAD
import type { CaregiverLink, CaregiverPermissionLevel } from '@/types';

export function useCaregiverLinks() {
  const { user, profile } = useAuth();
=======
import type { CaregiverLink } from '@/types';

export function useCaregiverLinks() {
  const { user } = useAuth();
>>>>>>> origin/production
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
<<<<<<< HEAD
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
=======
  }, [refresh]);

  const generateInvite = async () => {
    if (!user) return '';
    const code = await caregiverService.generateInviteCode(user.id);
    await refresh();
    return code;
  };

  const acceptInvite = async (code: string) => {
    if (!user) return;
    await caregiverService.acceptInvite(code, user.id);
>>>>>>> origin/production
    await refresh();
  };

  const removeLink = async (linkId: string) => {
    await caregiverService.removeLink(linkId);
    await refresh();
  };

<<<<<<< HEAD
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
=======
  return { links, loading, refresh, generateInvite, acceptInvite, removeLink };
>>>>>>> origin/production
}
