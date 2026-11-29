import React from 'react';
import { WifiOff } from 'lucide-react';
import { useConnectivity } from '@/hooks/useConnectivity';

export default function OfflineBanner() {
  const { isOnline } = useConnectivity();

  if (isOnline) return null;

  return (
    <div className="fixed top-16 left-0 right-0 z-40 bg-amber-500 text-white text-center px-3 py-1.5 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm">
      <WifiOff size={15} className="shrink-0" />
      <span className="truncate">Offline mode — cached data shown. Syncs automatically when online.</span>
    </div>
  );
}
