import { useState, useEffect, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { syncService } from '@/services/sync';
import { useAuth } from '@/contexts/AuthContext';

export function useConnectivity() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const { user } = useAuth();

  const handleOnline = useCallback(async () => {
    setIsOnline(true);
    if (user) {
      const result = await syncService.syncPendingChanges();
      if (result.synced > 0) {
        setLastSynced(new Date());
        await syncService.pullLatestData(user.id);
      }
    }
  }, [user]);

  const handleOffline = useCallback(() => { setIsOnline(false); }, []);

  useEffect(() => {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (Capacitor.isNativePlatform()) {
      import('@capacitor/network').then(({ Network }) => {
        Network.addListener('networkStatusChange', (status) => {
          if (status.connected) handleOnline(); else handleOffline();
        });
      });
    }
    return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
  }, [handleOnline, handleOffline]);

  return { isOnline, lastSynced };
}
