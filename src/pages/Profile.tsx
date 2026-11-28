<<<<<<< HEAD
import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useCaregiverLinks } from '@/features/caregiver/useCaregiverLinks';
import { biometricService, type BiometricAvailability } from '@/services/biometric';
import type { CaregiverPermissionLevel, SupportedLanguage } from '@/types';
import {
  Fingerprint,
  Moon,
  Sun,
  Monitor,
  Users,
  ShieldCheck,
  Copy,
  Check,
  Trash2,
  KeyRound,
  BellRing,
  Phone,
} from 'lucide-react';

export default function Profile() {
  const { user, profile, updateProfile, setupPin } = useAuth();
  const { theme, setTheme } = useTheme();
  const {
    links,
    connectCaregiverByCode,
    respondToRequest,
    updatePermission,
    removeLink,
  } = useCaregiverLinks();

  const isCaregiver = profile?.role === 'caregiver';
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [emergencyName, setEmergencyName] = useState(profile?.emergency_contact_name || '');
  const [emergencyPhone, setEmergencyPhone] = useState(profile?.emergency_contact_phone || '');
  const [language, setLanguage] = useState<SupportedLanguage>(profile?.preferred_language || 'en');
  const [quietStart, setQuietStart] = useState(profile?.quiet_hours_start || '22:00');
  const [quietEnd, setQuietEnd] = useState(profile?.quiet_hours_end || '07:00');
  const [reminderLimit, setReminderLimit] = useState(profile?.reminder_limit ?? 4);
  const [graceMinutes, setGraceMinutes] = useState(profile?.grace_period_minutes ?? 60);

  const [bioAvailability, setBioAvailability] = useState<BiometricAvailability | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [caregiverCodeInput, setCaregiverCodeInput] = useState('');
  const [caregiverPerm, setCaregiverPerm] = useState<CaregiverPermissionLevel>('primary');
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
    setEmergencyName(profile.emergency_contact_name || '');
    setEmergencyPhone(profile.emergency_contact_phone || '');
    setLanguage(profile.preferred_language || 'en');
    setQuietStart(profile.quiet_hours_start || '22:00');
    setQuietEnd(profile.quiet_hours_end || '07:00');
    setReminderLimit(profile.reminder_limit ?? 4);
    setGraceMinutes(profile.grace_period_minutes ?? 60);
  }, [profile]);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    await updateProfile({
      full_name: fullName.trim(),
      phone: phone.trim(),
      emergency_contact_name: emergencyName.trim(),
      emergency_contact_phone: emergencyPhone.trim(),
      preferred_language: language,
      quiet_hours_start: quietStart,
      quiet_hours_end: quietEnd,
      reminder_limit: Number(reminderLimit),
      grace_period_minutes: Number(graceMinutes),
    });
    setStatusMsg('Profile & reminder preferences saved.');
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
    if (pinInput.length < 4) {
      setErrorMsg('PIN must be 4 to 6 digits.');
      return;
    }
    await setupPin(pinInput);
    setPinInput('');
    setStatusMsg('Security PIN saved successfully.');
  };

  const handleConnectCaregiver = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await connectCaregiverByCode(caregiverCodeInput, caregiverPerm);
      setCaregiverCodeInput('');
      setStatusMsg('Caregiver connected successfully!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not connect caregiver.');
    }
  };

  const copyId = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const pendingRequests = links.filter(
    (l) => l.patient_id === user?.id && l.permission_status === 'pending'
  );
  const activeLinks = links.filter((l) => l.permission_status === 'approved');

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="page-title">Profile & Security Settings</h1>
        <p className="text-base text-slate-600 dark:text-stone-400 mt-1">
          Manage your contact details, caregiver connections, biometric lock, and reminder preferences.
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

      {/* Identity & Shareable Caregiver ID / Patient ID */}
      <div className="card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-teal-700 text-white flex items-center justify-center font-extrabold text-2xl">
              {profile?.full_name?.charAt(0) || 'U'}
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {profile?.full_name || 'User'}
              </h2>
              <p className="text-sm font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                {profile?.role || 'patient'} Account
              </p>
            </div>
          </div>

          {isCaregiver && profile?.caregiver_code ? (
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
                  <p className="text-xs font-bold uppercase text-slate-500">Your Patient ID</p>
                  <p className="text-xs font-mono font-bold text-slate-800 dark:text-stone-200">
                    {user.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyId(user.id)}
                  className="p-2 rounded-xl bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-700"
                >
                  {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                </button>
              </div>
            )
          )}
        </div>
      </div>

      {/* Patient Caregiver Management */}
      {!isCaregiver && (
        <div className="card space-y-5">
          <h3 className="section-title flex items-center gap-2">
            <Users className="text-teal-700" /> Connected Caregivers
          </h3>

          {pendingRequests.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-bold text-amber-800 dark:text-amber-300">
                Pending Connection Requests (Approve or Reject)
              </p>
              {pendingRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {req.caregiver?.full_name || 'Caregiver'} wants to connect
                    </p>
                    <p className="text-sm text-slate-600 dark:text-stone-300">
                      Caregiver ID: {req.caregiver?.caregiver_code || req.caregiver_id}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => respondToRequest(req.id, 'approved', 'secondary')}
                      className="btn-success py-2 px-4 min-h-[42px] text-sm"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => respondToRequest(req.id, 'rejected')}
                      className="btn-danger py-2 px-4 min-h-[42px] text-sm"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleConnectCaregiver} className="space-y-3">
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200">
              Add a Caregiver using their Caregiver ID (e.g., CG-482910)
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                required
                className="input-field flex-1 uppercase font-mono"
                placeholder="CG-482910"
                value={caregiverCodeInput}
                onChange={(e) => setCaregiverCodeInput(e.target.value)}
              />
              <select
                className="input-field sm:w-48"
                value={caregiverPerm}
                onChange={(e) => setCaregiverPerm(e.target.value as CaregiverPermissionLevel)}
              >
                <option value="primary">Primary Caregiver</option>
                <option value="secondary">Secondary Caregiver</option>
                <option value="read_only">Read-only Caregiver</option>
              </select>
              <button type="submit" className="btn-primary">
                Connect
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {activeLinks.length === 0 ? (
              <p className="text-sm text-slate-500">No caregivers connected yet.</p>
            ) : (
              activeLinks.map((link) => (
                <div
                  key={link.id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {link.caregiver?.full_name || 'Caregiver'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-stone-400">
                      ID: {link.caregiver?.caregiver_code || link.caregiver_id}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      className="px-3 py-2 rounded-xl border border-slate-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-sm font-bold"
                      value={link.permission_level}
                      onChange={(e) =>
                        updatePermission(link.id, e.target.value as CaregiverPermissionLevel)
                      }
                    >
                      <option value="primary">Primary</option>
                      <option value="secondary">Secondary</option>
                      <option value="read_only">Read-only</option>
                    </select>
                    <button
                      onClick={() => removeLink(link.id)}
                      className="p-2.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Remove caregiver"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Personal & Reminder Settings */}
      <form onSubmit={handleSaveDetails} className="card space-y-4">
        <h3 className="section-title flex items-center gap-2">
          <BellRing className="text-teal-700" /> Personal & 30-Min Reminder Settings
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
          {!isCaregiver && (
            <>
              <div>
                <label className="block text-sm font-bold mb-1">Emergency Contact Name</label>
                <input
                  type="text"
                  className="input-field"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Emergency Contact Phone</label>
                <input
                  type="tel"
                  className="input-field"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                />
              </div>
            </>
          )}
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
          <div>
            <label className="block text-sm font-bold mb-1">
              30-Min Reminder Limit (max repeats)
            </label>
            <input
              type="number"
              min={1}
              max={12}
              className="input-field"
              value={reminderLimit}
              onChange={(e) => setReminderLimit(parseInt(e.target.value, 10) || 4)}
            />
          </div>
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
          Save Preferences
        </button>
      </form>

      {/* Biometric & PIN Security */}
      <div className="card space-y-4">
        <h3 className="section-title flex items-center gap-2">
          <Fingerprint className="text-teal-700" /> Biometric & PIN Security
        </h3>
        <p className="text-sm text-slate-600 dark:text-stone-300">
          Uses native device biometrics (Android BiometricPrompt / Face ID / Touch ID / Platform Passkey) with a secure local PIN fallback. Raw biometric data is never stored.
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
        <h3 className="section-title">Display Contrast & Theme</h3>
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
=======
import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { biometricService } from '@/services/biometric';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { Fingerprint, Moon, Sun, Monitor, Users, ShieldCheck } from 'lucide-react';

export default function Profile() {
  const { profile, updateProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const [bioActive, setBioActive] = useState(profile?.biometric_enabled ?? true);
  const [inviteCode, setInviteCode] = useState('');

  const handleToggleBio = async () => {
    const next = !bioActive;
    setBioActive(next);
    await updateProfile({ biometric_enabled: next });
  };

  const handleGenerateCaregiverInvite = async () => {
    const code = await caregiverService.generateInviteCode();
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
>>>>>>> origin/production
              }`}
            >
              {t === 'light' ? <Sun size={20} /> : t === 'dark' ? <Moon size={20} /> : <Monitor size={20} />}
              {t}
            </button>
          ))}
        </div>
      </div>
<<<<<<< HEAD
=======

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
>>>>>>> origin/production
    </div>
  );
}
