import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { notificationService, REMINDER_INTERVAL_MINUTES } from '@/services/notifications';
import { buildDailyVoiceBriefing } from '@/features/ai-assistant/aiService';
import { speakText } from '@/services/voice';
import { formatTime12h } from '@/utils/id';
import type { CaregiverLink, DoseLog } from '@/types';
import {
  Check,
  Clock,
  Mic,
  Phone,
  Volume2,
  X,
  CheckCircle2,
  AlertCircle,
  Utensils,
  ChevronRight,
} from 'lucide-react';

export default function PatientHome() {
  const { user, profile } = useAuth();
  const [todayDoses, setTodayDoses] = useState<DoseLog[]>([]);
  const [caregivers, setCaregivers] = useState<CaregiverLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(new Date());
  const [feedback, setFeedback] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [doses, cgLinks] = await Promise.all([
        scheduleService.getTodayDoses(user.id, profile),
        caregiverService.getConnectedCaregivers(user.id),
      ]);
      setTodayDoses(doses);
      setCaregivers(cgLinks);
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    loadData();
    const onUpdated = () => loadData();
    window.addEventListener('medicare:data-updated', onUpdated);
    const clockTimer = setInterval(() => setNow(new Date()), 30000);
    return () => {
      window.removeEventListener('medicare:data-updated', onUpdated);
      clearInterval(clockTimer);
    };
  }, [loadData]);

  const handleMarkTaken = async (doseId: string, medName: string) => {
    await scheduleService.markDose(doseId, 'taken', {
      source: 'manual',
      patientName: profile?.full_name,
    });
    setFeedback(`Marked ${medName} as taken.`);
    loadData();
  };

  const handleRemindLater = async (doseId: string, medName: string) => {
    await notificationService.snoozeDose(doseId, REMINDER_INTERVAL_MINUTES);
    setFeedback(`We will remind you about ${medName} in ${REMINDER_INTERVAL_MINUTES} minutes.`);
    loadData();
  };

  const handleSkip = async (doseId: string, medName: string) => {
    await scheduleService.markDose(doseId, 'skipped', {
      source: 'manual',
      patientName: profile?.full_name,
    });
    setFeedback(`Skipped ${medName}. Your caregiver has been notified.`);
    loadData();
  };

  const handleHearUpdate = async () => {
    if (!user) return;
    const text = await buildDailyVoiceBriefing(
      user.id,
      profile?.full_name,
      profile?.preferred_language || 'en',
      user.id,
      profile
    );
    speakText(text, { language: profile?.preferred_language || 'en' });
  };

  const takenDoses = todayDoses.filter((d) => d.status === 'taken');
  const pendingDoses = todayDoses.filter((d) => d.status === 'pending');
  const nextDose = pendingDoses[0] || null;
  const primaryCaregiver = caregivers[0];

  const greetingHour = now.getHours();
  const greetingText =
    greetingHour < 12 ? 'Good Morning' : greetingHour < 17 ? 'Good Afternoon' : 'Good Evening';

  const dateFormatted = now.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-teal-700 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* 1. Greeting + Current Date & Time */}
      <div className="card bg-white dark:bg-stone-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-teal-700 dark:text-teal-400">
            {dateFormatted} · {timeFormatted}
          </p>
          <h1 className="page-title mt-1">
            {greetingText}, {profile?.full_name || 'Friend'}
          </h1>
        </div>
        <button
          onClick={handleHearUpdate}
          className="btn-secondary flex items-center justify-center gap-2 text-base"
        >
          <Volume2 size={22} className="text-teal-700 dark:text-teal-400" />
          Read Today's Plan
        </button>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 font-bold text-base flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback('')} className="p-1 text-emerald-800 dark:text-emerald-200">
            <X size={18} />
          </button>
        </div>
      )}

      {/* 2. Next Medicine Reminder Card */}
      {nextDose && nextDose.schedule?.medication ? (
        <div className="rounded-2xl bg-white dark:bg-stone-900 border-2 border-teal-700 p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-950 dark:text-amber-100 text-xs font-extrabold uppercase tracking-wider">
                Next Medicine Due
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                {nextDose.schedule.medication.medicine_name}
              </h2>
              <p className="text-lg font-bold text-slate-700 dark:text-stone-200 mt-0.5">
                {nextDose.schedule.medication.prescribed_dosage}
              </p>
            </div>

            <div className="text-right">
              <p className="text-xs font-bold uppercase text-slate-500">Time</p>
              <p className="text-2xl font-extrabold text-teal-800 dark:text-teal-300">
                {formatTime12h(nextDose.schedule.scheduled_time)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-base text-slate-700 dark:text-stone-200">
            {nextDose.schedule.meal_relation && nextDose.schedule.meal_relation !== 'any' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-stone-800 font-semibold capitalize">
                <Utensils size={18} />
                {nextDose.schedule.meal_relation.replace(/_/g, ' ')}
              </span>
            )}
            {nextDose.schedule.medication.instructions && (
              <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-stone-800 font-medium">
                {nextDose.schedule.medication.instructions}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <button
              onClick={() =>
                handleMarkTaken(nextDose.id, nextDose.schedule!.medication!.medicine_name)
              }
              className="btn-success text-lg flex items-center justify-center gap-2"
            >
              <Check size={22} />
              Mark as Taken
            </button>
            <button
              onClick={() =>
                handleRemindLater(nextDose.id, nextDose.schedule!.medication!.medicine_name)
              }
              className="btn-secondary text-base flex items-center justify-center gap-2"
            >
              <Clock size={20} />
              Remind in 30m
            </button>
            <button
              onClick={() => handleSkip(nextDose.id, nextDose.schedule!.medication!.medicine_name)}
              className="btn-warning text-base flex items-center justify-center gap-2"
            >
              <X size={20} />
              Skip Medicine
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-300 dark:border-emerald-800 p-6 flex items-center gap-4">
          <CheckCircle2 size={36} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
          <div>
            <h2 className="text-xl font-extrabold text-emerald-950 dark:text-emerald-100">
              {todayDoses.length === 0
                ? 'No medicines scheduled for today'
                : 'All medicines taken for now!'}
            </h2>
            <p className="text-base text-emerald-800 dark:text-emerald-200 mt-0.5">
              {todayDoses.length === 0
                ? 'Your caregiver can add medicines or you can request one under My Medicines.'
                : 'Great job staying on track today.'}
            </p>
          </div>
        </div>
      )}

      {/* 3. Large Voice Assistant CTA + Taken / Pending Counters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/patient/voice"
          className="md:col-span-1 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white p-5 flex items-center gap-4 transition-colors"
        >
          <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <Mic size={30} />
          </div>
          <div>
            <p className="text-lg font-extrabold leading-tight">Talk to Voice Assistant</p>
            <p className="text-sm text-teal-100 mt-0.5">English, हिन्दी & Hinglish</p>
          </div>
        </Link>

        <div className="card flex items-center justify-between border-l-4 border-l-emerald-700">
          <div>
            <p className="text-sm font-bold text-slate-600 dark:text-stone-400">Already Taken</p>
            <p className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
              {takenDoses.length}
            </p>
          </div>
          <CheckCircle2 size={32} className="text-emerald-700 dark:text-emerald-400" />
        </div>

        <div className="card flex items-center justify-between border-l-4 border-l-amber-600">
          <div>
            <p className="text-sm font-bold text-slate-600 dark:text-stone-400">Pending Today</p>
            <p className="text-3xl font-extrabold text-amber-700 dark:text-amber-400 mt-1">
              {pendingDoses.length}
            </p>
          </div>
          <Clock size={32} className="text-amber-600 dark:text-amber-400" />
        </div>
      </div>

      {/* 4. Today's Medicine Schedule (Chronological Overview) */}
      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Today's Medicine Schedule</h2>
          <Link
            to="/patient/schedule"
            className="inline-flex items-center gap-1 text-base font-bold text-teal-700 dark:text-teal-400 hover:underline"
          >
            Full Schedule <ChevronRight size={18} />
          </Link>
        </div>

        {todayDoses.length === 0 ? (
          <p className="text-base text-slate-600 dark:text-stone-400 py-4">
            No doses scheduled for today.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-stone-800">
            {todayDoses.map((dose) => {
              const med = dose.schedule?.medication;
              if (!med || !dose.schedule) return null;
              const statusBadge =
                dose.status === 'taken'
                  ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                  : dose.status === 'missed'
                  ? 'bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200'
                  : dose.status === 'skipped'
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                  : 'bg-amber-50 text-amber-900 border border-amber-300 dark:bg-amber-950/30 dark:text-amber-200';
              const statusLabel =
                dose.status === 'taken'
                  ? 'Taken'
                  : dose.status === 'missed'
                  ? 'Missed'
                  : dose.status === 'skipped'
                  ? 'Skipped'
                  : 'Pending';

              return (
                <div
                  key={dose.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-lg font-bold text-slate-900 dark:text-white">
                      {formatTime12h(dose.schedule.scheduled_time)} — {med.medicine_name}{' '}
                      <span className="text-slate-600 dark:text-stone-300 font-semibold">
                        ({med.prescribed_dosage})
                      </span>
                    </p>
                    {dose.schedule.meal_relation && dose.schedule.meal_relation !== 'any' && (
                      <p className="text-sm text-slate-600 dark:text-stone-400 capitalize">
                        {dose.schedule.meal_relation.replace(/_/g, ' ')}
                      </p>
                    )}
                  </div>
                  <span className={`self-start sm:self-center px-3.5 py-1.5 rounded-xl text-sm font-extrabold ${statusBadge}`}>
                    {statusLabel}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Emergency / Caregiver Contact Card */}
      <div className="card bg-slate-50 dark:bg-stone-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
            <AlertCircle size={24} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Caregiver & Emergency Contact
            </h3>
            <p className="text-base text-slate-700 dark:text-stone-300">
              {primaryCaregiver?.caregiver?.full_name ||
                profile?.emergency_contact_name ||
                'No caregiver connected yet'}
            </p>
            {(primaryCaregiver?.caregiver?.phone || profile?.emergency_contact_phone) && (
              <p className="text-sm font-semibold text-slate-600 dark:text-stone-400">
                {primaryCaregiver?.caregiver?.phone || profile?.emergency_contact_phone}
              </p>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          {(primaryCaregiver?.caregiver?.phone || profile?.emergency_contact_phone) ? (
            <a
              href={`tel:${primaryCaregiver?.caregiver?.phone || profile?.emergency_contact_phone}`}
              className="btn-primary flex items-center gap-2 text-base"
            >
              <Phone size={20} />
              Call Caregiver
            </a>
          ) : (
            <Link to="/patient/profile" className="btn-secondary flex items-center gap-2 text-base">
              Connect Caregiver
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
