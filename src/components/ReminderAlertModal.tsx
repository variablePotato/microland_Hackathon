import React, { useEffect, useState } from 'react';
import { BellRing, Check, Clock, Volume2, X, Utensils } from 'lucide-react';
import { playReminderChime, REMINDER_INTERVAL_MINUTES } from '@/services/notifications';
import { speakText, stopSpeaking } from '@/services/voice';
import { formatTime12h } from '@/utils/id';
import type { DoseLog, SupportedLanguage } from '@/types';

const SNOOZE_OPTIONS = [1, 5, 10, 15, 30, 60];

interface ReminderAlertModalProps {
  dose: DoseLog | null;
  reminderRound?: number;
  language?: SupportedLanguage;
  onMarkTaken: (doseId: string) => void;
  onMarkSkipped: (doseId: string) => void;
  onRemindLater: (doseId: string, minutes?: number) => void;
  onDismiss: () => void;
}

export default function ReminderAlertModal({
  dose,
  reminderRound = 1,
  language = 'en',
  onMarkTaken,
  onMarkSkipped,
  onRemindLater,
  onDismiss,
}: ReminderAlertModalProps) {
  const [snoozeMinutes, setSnoozeMinutes] = useState(REMINDER_INTERVAL_MINUTES);
  const med = dose?.schedule?.medication;
  const schedule = dose?.schedule;

  const spokenAnnouncement =
    med && schedule
      ? language === 'hi'
        ? `दवा का समय हो गया है। कृपया ${med.medicine_name}, ${med.prescribed_dosage} लें।`
        : language === 'hinglish'
        ? `Dawa ka time ho gaya hai. Kripya ${med.medicine_name}, ${med.prescribed_dosage} le lein.`
        : `Medicine reminder: It is ${formatTime12h(schedule.scheduled_time)}. Time to take ${med.medicine_name}, ${med.prescribed_dosage}${
            schedule.meal_relation && schedule.meal_relation !== 'any'
              ? `, ${schedule.meal_relation.replace(/_/g, ' ')}`
              : ''
          }.`
      : '';

  useEffect(() => {
    if (!dose || !med || !schedule) return;
    playReminderChime();
    const timer = setTimeout(() => {
      speakText(spokenAnnouncement, { language });
    }, 600);
    return () => {
      clearTimeout(timer);
      stopSpeaking();
    };
  }, [dose?.id, reminderRound]);

  if (!dose || !med || !schedule) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-stone-900 border-2 border-teal-700 p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <BellRing size={26} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                Medicine Reminder {reminderRound > 1 ? `· Follow-up #${reminderRound}` : ''}
              </p>
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {med.medicine_name}
              </h2>
            </div>
          </div>

          <button
            onClick={() => speakText(spokenAnnouncement, { language })}
            className="p-3 rounded-xl bg-teal-50 dark:bg-teal-900/40 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800"
            title="Read reminder aloud"
          >
            <Volume2 size={22} />
          </button>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 p-4 space-y-2.5 text-base">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-stone-400">Dosage</span>
            <span className="font-bold text-slate-900 dark:text-white">{med.prescribed_dosage}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-stone-400">Scheduled Time</span>
            <span className="inline-flex items-center gap-1.5 font-bold text-teal-800 dark:text-teal-300">
              <Clock size={16} />
              {formatTime12h(schedule.scheduled_time)}
            </span>
          </div>
          {schedule.meal_relation && schedule.meal_relation !== 'any' && (
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-stone-400">Instruction</span>
              <span className="inline-flex items-center gap-1.5 font-bold capitalize text-slate-900 dark:text-stone-100">
                <Utensils size={15} />
                {schedule.meal_relation.replace(/_/g, ' ')}
              </span>
            </div>
          )}
          {med.instructions && (
            <p className="text-sm text-slate-700 dark:text-stone-300 pt-2 border-t border-slate-200 dark:border-stone-700">
              {med.instructions}
            </p>
          )}
        </div>

        <div className="space-y-3">
          <button
            onClick={() => {
              stopSpeaking();
              onMarkTaken(dose.id);
            }}
            className="btn-success w-full text-lg flex items-center justify-center gap-2"
          >
            <Check size={22} />
            Mark as Taken
          </button>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-xs font-bold text-slate-500 dark:text-stone-400">
                Snooze duration:
              </span>
              <div className="flex flex-wrap gap-1">
                {SNOOZE_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSnoozeMinutes(m)}
                    className={`px-2 py-1 rounded-lg text-xs font-bold border transition-colors ${
                      snoozeMinutes === m
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-slate-100 dark:bg-stone-800 text-slate-700 dark:text-stone-300 border-slate-200 dark:border-stone-700'
                    }`}
                  >
                    {m >= 60 ? `${m / 60}h` : `${m}m`}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => {
                  stopSpeaking();
                  onRemindLater(dose.id, snoozeMinutes);
                }}
                className="btn-secondary text-sm flex items-center justify-center gap-1.5"
              >
                <Clock size={18} />
                Remind in {snoozeMinutes >= 60 ? `${snoozeMinutes / 60}h` : `${snoozeMinutes}m`}
              </button>

              <button
                onClick={() => {
                  stopSpeaking();
                  onMarkSkipped(dose.id);
                }}
                className="btn-warning text-sm flex items-center justify-center gap-1.5"
              >
                <X size={18} />
                Skip Medicine
              </button>
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            stopSpeaking();
            onDismiss();
          }}
          className="w-full py-2 text-center text-sm font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-stone-200"
        >
          Close (will remind again in {REMINDER_INTERVAL_MINUTES} minutes)
        </button>
      </div>
    </div>
  );
}
