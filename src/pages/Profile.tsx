import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { biometricService } from '@/services/biometric';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { Fingerprint, Moon, Sun, Monitor, Users, ShieldCheck } from 'lucide-react';

export default function Profile() {
  const { user, profile, updateProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const [bioActive, setBioActive] = useState(Boolean(profile?.biometric_enabled));
  const [bioHardwareAvailable, setBioHardwareAvailable] = useState(true);
  const [inviteCode, setInviteCode] = useState('');

  useEffect(() => {
    setBioActive(Boolean(profile?.biometric_enabled));
  }, [profile?.biometric_enabled]);

  useEffect(() => {
    biometricService.isAvailable().then(setBioHardwareAvailable);
  }, []);

  const handleToggleBio = async () => {
    const next = !bioActive;
    setBioActive(next);
    await updateProfile({ biometric_enabled: next });
  };

  const handleGenerateCaregiverInvite = async () => {
    if (!user) return;
    const code = await caregiverService.generateInviteCode(user.id);
    setInviteCode(code);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">Profile & Native Preferences</h1>
        <p className="text-sm text-gray-500 mt-1">Configure user role, biometric lock, caregiver sync, and themes.</p>
      </div>

      {/* Profile Info */}
      <div className="card space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-medicare/20 flex items-center justify-center text-medicare font-bold text-2xl">
            {profile?.full_name?.charAt(0) || 'S'}
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              {profile?.full_name || 'Senior Citizen Patient'}
            </h2>
            <p className="text-sm text-gray-500 capitalize">Role: {profile?.role || 'patient'}</p>
          </div>
        </div>
      </div>

      {/* Biometrics */}
      <div className="card space-y-4">
        <h3 className="section-title flex items-center gap-2">
          <Fingerprint className="text-medicare" /> Biometric Authentication (Caregiver Lock)
        </h3>
        <p className="text-sm text-gray-500">
          Enforce Android native fingerprint or biometric authentication when accessing medication schedules and doses.
          {!bioHardwareAvailable && ' (On web browsers without native biometrics, your account password will be required as fallback.)'}
        </p>

        <div className="flex items-center justify-between p-4 rounded-xl bg-gray-50 dark:bg-gray-700/50">
          <div>
            <p className="font-semibold text-gray-900 dark:text-white">Enable Biometric Login</p>
            <p className="text-xs text-gray-400">Protects schedule changes and records</p>
          </div>
          <button
            onClick={handleToggleBio}
            className={`w-12 h-6 rounded-full transition-colors p-1 ${bioActive ? 'bg-medicare' : 'bg-gray-300 dark:bg-gray-600'}`}
          >
            <div className={`w-4 h-4 rounded-full bg-white transition-transform ${bioActive ? 'translate-x-6' : ''}`} />
          </button>
        </div>
      </div>

      {/* Theme Settings */}
      <div className="card space-y-4">
        <h3 className="section-title">Visual Appearance & Contrast</h3>
        <div className="grid grid-cols-3 gap-3">
          {(['light', 'dark', 'system'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTheme(t)}
              className={`p-4 rounded-xl border flex flex-col items-center gap-2 capitalize font-medium text-sm transition-all ${
                theme === t
                  ? 'border-medicare bg-medicare/10 text-medicare'
                  : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
              }`}
            >
              {t === 'light' ? <Sun size={20} /> : t === 'dark' ? <Moon size={20} /> : <Monitor size={20} />}
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Caregiver Linking */}
      <div className="card space-y-4">
        <h3 className="section-title flex items-center gap-2">
          <Users className="text-medicare" /> Caregiver Companion Linking
        </h3>
        <p className="text-sm text-gray-500">
          Generate a secure invite code for a family member or caregiver to monitor missed doses remotely.
        </p>

        <div className="flex items-center gap-3">
          <button
            onClick={handleGenerateCaregiverInvite}
            className="btn-secondary text-sm flex items-center gap-2"
          >
            <ShieldCheck size={16} /> Generate Invite Code
          </button>
          {inviteCode && (
            <div className="px-4 py-2 bg-medicare/10 border border-medicare/30 rounded-xl font-mono font-bold text-medicare text-lg tracking-wider">
              {inviteCode}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
