import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { caregiverService } from './caregiverService';
import type { CaregiverLink } from '@/types';

export function useCaregiverLinks() {
  const { user } = useAuth();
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
    await refresh();
  };

  const removeLink = async (linkId: string) => {
    await caregiverService.removeLink(linkId);
    await refresh();
  };

  return { links, loading, refresh, generateInvite, acceptInvite, removeLink };
}
