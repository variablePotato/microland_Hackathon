<<<<<<< HEAD
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import BiometricGateModal from '@/components/BiometricGateModal';
import type { UserRole } from '@/types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPortal: UserRole;
}

export default function ProtectedRoute({ children, requiredPortal }: ProtectedRouteProps) {
  const { user, profile, loading, biometricLocked } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8faf9] dark:bg-stone-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-teal-700 border-t-transparent rounded-full animate-spin" />
          <p className="text-base font-semibold text-slate-700 dark:text-stone-200">
            Loading MediCare...
          </p>
=======
import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { biometricService } from '@/services/biometric';
import { Fingerprint } from 'lucide-react';

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const [bioChecked, setBioChecked] = useState(false);
  const [bioVerified, setBioVerified] = useState(false);
  const [bioError, setBioError] = useState('');

  useEffect(() => {
    if (!user) {
      setBioChecked(false);
      setBioVerified(false);
      return;
    }

    const alreadyUnlocked = sessionStorage.getItem('medicare_bio_unlocked') === 'true';
    if (!profile?.biometric_enabled || alreadyUnlocked) {
      setBioVerified(true);
      setBioChecked(true);
      return;
    }

    biometricService.verify().then((res) => {
      setBioVerified(res.verified);
      setBioChecked(true);
      if (res.verified) {
        sessionStorage.setItem('medicare_bio_unlocked', 'true');
      } else {
        setBioError(res.error || 'Biometric verification required');
      }
    });
  }, [user, profile?.biometric_enabled]);

  if (loading || (user && !bioChecked)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-medicare border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500 dark:text-gray-400">Loading MediCare...</p>
>>>>>>> origin/production
        </div>
      </div>
    );
  }

  if (!user) {
<<<<<<< HEAD
    return <Navigate to={`/${requiredPortal}/login`} replace />;
  }

  if (biometricLocked) {
    return <BiometricGateModal mode="session_lock" />;
  }

  if (profile && profile.role !== requiredPortal) {
    return <Navigate to={`/${profile.role}`} replace />;
=======
    return <Navigate to="/login" replace />;
  }

  if (!bioVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50 dark:bg-gray-900">
        <div className="card max-w-sm w-full text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-medicare/10 text-medicare flex items-center justify-center">
            <Fingerprint size={36} />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">MediCare Locked</h2>
          <p className="text-sm text-gray-500">{bioError || 'Verify your fingerprint to continue.'}</p>
          <button
            onClick={async () => {
              const res = await biometricService.verify();
              if (res.verified) {
                sessionStorage.setItem('medicare_bio_unlocked', 'true');
                setBioVerified(true);
                setBioError('');
              } else {
                setBioError(res.error || 'Verification failed');
              }
            }}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            <Fingerprint size={18} />
            Unlock with Biometrics
          </button>
        </div>
      </div>
    );
>>>>>>> origin/production
  }

  return <>{children}</>;
}
