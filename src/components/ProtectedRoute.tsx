import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { biometricService } from '@/services/biometric';
import { Fingerprint, Lock, LogOut } from 'lucide-react';

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, isDemoMode, verifyPassword, signOut } = useAuth();
  const [bioChecked, setBioChecked] = useState(false);
  const [bioVerified, setBioVerified] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioError, setBioError] = useState('');
  const [fallbackPassword, setFallbackPassword] = useState('');
  const [verifyingPassword, setVerifyingPassword] = useState(false);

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
      setBioAvailable(res.available);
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
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const handlePasswordUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setBioError('');
    setVerifyingPassword(true);
    try {
      const ok = await verifyPassword(fallbackPassword);
      if (ok) {
        sessionStorage.setItem('medicare_bio_unlocked', 'true');
        setBioVerified(true);
        setFallbackPassword('');
      } else {
        setBioError('Incorrect password. Please try again or sign out.');
      }
    } finally {
      setVerifyingPassword(false);
    }
  };

  if (!bioVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50 dark:bg-gray-900">
        <div className="card max-w-sm w-full text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-medicare/10 text-medicare flex items-center justify-center">
            <Fingerprint size={36} />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">MediCare Locked</h2>
          <p className="text-sm text-gray-500">{bioError || 'Verify your identity to continue.'}</p>

          {bioAvailable && (
            <button
              type="button"
              onClick={async () => {
                const res = await biometricService.verify();
                setBioAvailable(res.available);
                if (res.verified) {
                  sessionStorage.setItem('medicare_bio_unlocked', 'true');
                  setBioVerified(true);
                  setBioError('');
                } else {
                  setBioError(res.error || 'Biometric verification failed');
                }
              }}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              <Fingerprint size={18} />
              Unlock with Biometrics
            </button>
          )}

          {!isDemoMode && (
            <form onSubmit={handlePasswordUnlock} className="space-y-2.5 pt-2 border-t border-gray-100 dark:border-gray-700 text-left">
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
                Password Fallback
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 text-gray-400" size={16} />
                <input
                  type="password"
                  required
                  className="input-field pl-9 py-2 text-sm"
                  placeholder="Enter account password"
                  value={fallbackPassword}
                  onChange={(e) => setFallbackPassword(e.target.value)}
                />
              </div>
              <button
                type="submit"
                disabled={verifyingPassword || !fallbackPassword}
                className="btn-secondary w-full py-2 text-sm"
              >
                {verifyingPassword ? 'Verifying...' : 'Unlock with Password'}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={signOut}
            className="w-full py-2 text-xs text-gray-500 hover:text-red-500 flex items-center justify-center gap-1"
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
