import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useCaregiverLinks } from '@/features/caregiver/useCaregiverLinks';
import { biometricService, type BiometricAvailability } from '@/services/biometric';
import type { SupportedLanguage } from '@/types';
import {
  Fingerprint,
  Moon,
  Sun,
  Monitor,
  ShieldCheck,
  Copy,
  Check,
  KeyRound,
  BellRing,
  Users,
  ArrowRight,
  UserCheck,
} from 'lucide-react';

export default function CaregiverProfile() {
  const { user, profile, updateProfile, setupPin } = useAuth();
  const { theme, setTheme } = useTheme();
  const { links } = useCaregiverLinks();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [language, setLanguage] = useState<SupportedLanguage>(profile?.preferred_language || 'en');
  const [quietStart, setQuietStart] = useState(profile?.quiet_hours_start || '22:00');
  const [quietEnd, setQuietEnd] = useState(profile?.quiet_hours_end || '07:00');

  const [bioAvailability, setBioAvailability] = useState<BiometricAvailability | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    biometricService.checkAvailability().then(setBioAvailability);
  }, []);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || '');
    setPhone(profile.phone || '');
    setLanguage(profile.preferred_language || 'en');
    setQuietStart(profile.quiet_hours_start || '22:00');
    setQuietEnd(profile.quiet_hours_end || '07:00');
  }, [profile]);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
        preferred_language: language,
        quiet_hours_start: quietStart,
        quiet_hours_end: quietEnd,
      });
      setStatusMsg('Caregiver profile & alert preferences saved.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not save profile.');
    }
  };

  const handleToggleBiometric = async () => {
    if (!user || !profile) return;
    setErrorMsg('');
    const next = !profile.biometric_enabled;
    if (next) {
      if (bioAvailability?.method === 'webauthn') {
        const enrolled = await biometricService.enrollWebAuthn(user.id, profile.full_name);
        if (!enrolled) {
          setErrorMsg('Could not enroll browser passkey. Set a backup PIN below or try on mobile.');
          return;
        }
      } else if (!bioAvailability?.available && !profile.pin_hash) {
        setErrorMsg('Please set a 4–6 digit backup PIN below before enabling biometric/lock protection.');
        return;
      }
    }
    await updateProfile({ biometric_enabled: next });
    setStatusMsg(next ? 'Biometric / Lock protection enabled.' : 'Biometric lock disabled.');
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (pinInput.length < 4) {
      setErrorMsg('PIN must be 4 to 6 digits.');
      return;
    }
    await setupPin(pinInput);
    setPinInput('');
    setStatusMsg('Security PIN saved successfully.');
  };

  const copyId = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const approvedPatientsCount = links.filter(
    (l) => l.caregiver_id === user?.id && l.permission_status === 'approved'
  ).length;
  const pendingRequestsCount = links.filter(
    (l) => l.caregiver_id === user?.id && l.permission_status === 'pending'
  ).length;

  const displayName = profile?.full_name || user?.user_metadata?.full_name || 'Caregiver';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="page-title flex items-center gap-2.5">
          <ShieldCheck className="text-teal-700" size={28} /> Caregiver Profile
        </h1>
        <p className="text-base text-slate-600 dark:text-stone-400 mt-1">
          Manage your caregiver identity, shareable Caregiver ID, notification hours, and account security.
        </p>
      </div>

      {statusMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 text-emerald-900 dark:text-emerald-100 font-bold">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 text-rose-900 dark:text-rose-100 font-bold">
          {errorMsg}
        </div>
      )}

      {/* Caregiver Identity & Shareable Caregiver ID */}
      <div className="card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-teal-700 text-white flex items-center justify-center font-extrabold text-2xl">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {displayName}
              </h2>
              <p className="text-sm font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Caregiver Account
              </p>
              {user?.email && (
                <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">{user.email}</p>
              )}
            </div>
          </div>

          {profile?.caregiver_code ? (
            <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-300 dark:border-teal-800 flex items-center gap-3">
              <div>
                <p className="text-xs font-bold uppercase text-teal-800 dark:text-teal-300">
                  Your Shareable Caregiver ID
                </p>
                <p className="text-lg font-mono font-extrabold text-slate-900 dark:text-white">
                  {profile.caregiver_code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyId(profile.caregiver_code!)}
                className="p-2 rounded-xl bg-white dark:bg-stone-800 border border-slate-200 dark:border-stone-700"
                title="Copy Caregiver ID"
              >
                {copied ? <Check size={18} className="text-emerald-600" /> : <Copy size={18} />}
              </button>
            </div>
          ) : (
            user && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 flex items-center gap-3">
                <div>
                  <p className="text-xs font-bold uppercase text-slate-500">Caregiver User ID</p>
                  <p className="text-xs font-mono font-bold text-slate-800 dark:text-stone-200">
                    {user.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyId(user.id)}
                  className="p-2 rounded-xl bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-700"
                  title="Copy User ID"
                >
                  {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                </button>
              </div>
            )
          )}
        </div>
      </div>

      {/* Patient Connections Overview */}
      <div className="card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300">
            <Users size={22} />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900 dark:text-white">
              Connected Patients Overview
            </h3>
            <p className="text-sm text-slate-600 dark:text-stone-400">
              {approvedPatientsCount} authorized patient{approvedPatientsCount === 1 ? '' : 's'}
              {pendingRequestsCount > 0 ? ` · ${pendingRequestsCount} pending approval` : ''}
            </p>
          </div>
        </div>
        <Link to="/caregiver/patients" className="btn-secondary inline-flex items-center gap-2">
          Manage Patients <ArrowRight size={16} />
        </Link>
      </div>

      {/* Contact & Notification Preferences */}
      <form onSubmit={handleSaveDetails} className="card space-y-4">
        <h3 className="section-title flex items-center gap-2">
          <BellRing className="text-teal-700" /> Caregiver Contact & Alert Preferences
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold mb-1">Full Name</label>
            <input
              type="text"
              className="input-field"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">Phone Number</label>
            <input
              type="tel"
              className="input-field"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 ..."
            />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">Preferred Voice Language</label>
            <select
              className="input-field"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </div>
          <div className="hidden sm:block" />
          <div>
            <label className="block text-sm font-bold mb-1">Quiet Hours Start</label>
            <input
              type="time"
              className="input-field"
              value={quietStart}
              onChange={(e) => setQuietStart(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">Quiet Hours End</label>
            <input
              type="time"
              className="input-field"
              value={quietEnd}
              onChange={(e) => setQuietEnd(e.target.value)}
            />
          </div>
        </div>

        <button type="submit" className="btn-primary">
          Save Caregiver Profile
        </button>
      </form>

      {/* Biometric & PIN Security */}
      <div className="card space-y-4">
        <h3 className="section-title flex items-center gap-2">
          <Fingerprint className="text-teal-700" /> Biometric & PIN Security
        </h3>
        <p className="text-sm text-slate-600 dark:text-stone-300">
          Protect patient health records and switching between patient accounts with device biometrics or a backup PIN.
        </p>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-stone-800 flex items-center justify-between gap-4">
          <div>
            <p className="font-bold text-slate-900 dark:text-white">
              Require Biometric / PIN Unlock
            </p>
            <p className="text-xs text-slate-500 dark:text-stone-400">
              Hardware status:{' '}
              {bioAvailability?.available
                ? `Supported (${bioAvailability.method})`
                : 'PIN fallback required on this device'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleBiometric}
            className={`w-14 h-7 rounded-full transition-colors p-1 ${
              profile?.biometric_enabled ? 'bg-teal-700' : 'bg-slate-300 dark:bg-stone-600'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                profile?.biometric_enabled ? 'translate-x-7' : ''
              }`}
            />
          </button>
        </div>

        <form onSubmit={handleSavePin} className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <div className="relative flex-1">
            <KeyRound className="absolute left-3.5 top-3.5 text-slate-400" size={18} />
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4,6}"
              maxLength={6}
              className="input-field pl-10"
              placeholder="Set 4–6 digit backup PIN"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <button type="submit" className="btn-secondary">
            Save Backup PIN
          </button>
        </form>
      </div>

      {/* Theme */}
      <div className="card space-y-3">
        <h3 className="section-title flex items-center gap-2">
          <UserCheck className="text-teal-700" /> Display Contrast & Theme
        </h3>
        <div className="grid grid-cols-3 gap-3">
          {(['light', 'dark', 'system'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTheme(t)}
              className={`p-3.5 rounded-xl border-2 flex flex-col items-center gap-1.5 capitalize font-bold text-sm ${
                theme === t
                  ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200'
                  : 'border-slate-200 dark:border-stone-700 text-slate-600 dark:text-stone-300'
              }`}
            >
              {t === 'light' ? <Sun size={20} /> : t === 'dark' ? <Moon size={20} /> : <Monitor size={20} />}
              {t}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
