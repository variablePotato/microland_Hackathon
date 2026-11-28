import React, { useState, useEffect } from 'react';
import { Fingerprint, KeyRound, ShieldAlert, LogOut } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { biometricService, type BiometricAvailability } from '@/services/biometric';

interface BiometricGateModalProps {
  mode?: 'session_lock' | 'action_confirm';
  actionDescription?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export default function BiometricGateModal({
  mode = 'session_lock',
  actionDescription,
  onSuccess,
  onCancel,
}: BiometricGateModalProps) {
  const { user, profile, unlockWithBiometric, unlockWithPin, signOut } = useAuth();
  const [availability, setAvailability] = useState<BiometricAvailability | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    biometricService.checkAvailability().then(setAvailability);
  }, []);

  const handleBiometric = async () => {
    setError('');
    setBusy(true);
    try {
      if (mode === 'session_lock') {
        const res = await unlockWithBiometric();
        if (res.ok) {
          onSuccess?.();
        } else {
          setError(res.error || 'Biometric verification failed. Use your PIN below.');
        }
      } else if (user) {
        const res = await biometricService.verify({
          userId: user.id,
          title: 'Confirm Identity',
          reason: actionDescription || 'Verify identity before continuing',
        });
        if (res.verified) {
          onSuccess?.();
        } else {
          setError(res.error || 'Biometric verification failed. Use your PIN below.');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    setBusy(true);
    try {
      const ok =
        mode === 'session_lock'
          ? await unlockWithPin(pin)
          : await biometricService.verifyPin(pin, user.id, profile?.pin_hash);
      if (ok) {
        setPin('');
        onSuccess?.();
      } else {
        setError('Incorrect PIN. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const hasPin = Boolean(
    profile?.pin_hash || (user && localStorage.getItem(`medicare_pin_hash:${user.id}`))
  );

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-stone-900 border-2 border-slate-200 dark:border-stone-700 p-6 space-y-5 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Fingerprint size={26} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {mode === 'session_lock' ? 'Identity Verification Required' : 'Verify Your Identity'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-stone-300">
              {actionDescription || `Signed in as ${profile?.full_name || 'User'}`}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm flex items-start gap-2">
            <ShieldAlert size={18} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleBiometric}
          disabled={busy || !availability?.available}
          className="w-full py-3.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 dark:disabled:bg-stone-700 text-white font-bold text-base flex items-center justify-center gap-2 transition-colors"
        >
          <Fingerprint size={22} />
          {availability?.available
            ? `Verify with ${availability.method === 'native' ? 'Device Biometrics' : 'Device Passkey / Biometrics'}`
            : 'Device Biometrics Unavailable'}
        </button>

        {!availability?.available && availability?.reason && (
          <p className="text-xs text-slate-500 dark:text-stone-400 text-center">
            {availability.reason}
          </p>
        )}

        {hasPin ? (
          <form onSubmit={handlePinSubmit} className="space-y-3 pt-2 border-t border-slate-200 dark:border-stone-700">
            <label className="block text-sm font-semibold text-slate-700 dark:text-stone-200">
              <span className="inline-flex items-center gap-1.5">
                <KeyRound size={15} /> Or enter your 4–6 digit security PIN
              </span>
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]{4,6}"
                maxLength={6}
                required
                placeholder="Enter PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                className="input-field flex-1 text-center tracking-widest text-lg font-bold"
              />
              <button
                type="submit"
                disabled={busy || pin.length < 4}
                className="px-5 py-3 rounded-xl bg-slate-900 dark:bg-stone-100 text-white dark:text-stone-900 font-bold text-sm"
              >
                Unlock
              </button>
            </div>
          </form>
        ) : (
          <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-xl border border-amber-200 dark:border-amber-800">
            Tip: Set a backup security PIN in Profile & Settings so you can always unlock if device biometrics are unavailable.
          </p>
        )}

        <div className="flex items-center justify-between pt-2">
          {mode === 'session_lock' ? (
            <button
              type="button"
              onClick={signOut}
              className="text-sm font-semibold text-rose-700 dark:text-rose-400 inline-flex items-center gap-1.5 hover:underline"
            >
              <LogOut size={16} /> Sign out & use password
            </button>
          ) : (
            <button
              type="button"
              onClick={onCancel}
              className="text-sm font-semibold text-slate-600 dark:text-stone-300 hover:underline"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
