import React from 'react';
import { WifiOff } from 'lucide-react';
import { useConnectivity } from '@/hooks/useConnectivity';

export default function OfflineBanner() {
  const { isOnline } = useConnectivity();

  if (isOnline) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[60] bg-amber-500 text-white text-center py-1.5 text-sm font-medium flex items-center justify-center gap-2">
      <WifiOff size={16} />
      You're offline — cached data is shown. Changes will sync when you reconnect.
    </div>
  );
}
