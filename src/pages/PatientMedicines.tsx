import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { medicationService } from '@/features/medication/medicationService';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { medicineRequestService } from '@/features/requests/medicineRequestService';
import { notificationService, REMINDER_INTERVAL_MINUTES } from '@/services/notifications';
import { formatTime12h } from '@/utils/id';
import type { DoseLog, Medication, MedicineRequest } from '@/types';
import {
  Check,
  Clock,
  X,
  PlusCircle,
  Utensils,
  Mic,
  CheckCircle2,
  Hourglass,
  XCircle,
} from 'lucide-react';

const formIcons: Record<string, string> = {
  tablet: '💊',
  capsule: '💊',
  syrup: '🧴',
  injection: '💉',
  drops: '💧',
  inhaler: '🫁',
  other: '💊',
};

export default function PatientMedicines() {
  const { user, profile } = useAuth();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [todayDoses, setTodayDoses] = useState<DoseLog[]>([]);
  const [requests, setRequests] = useState<MedicineRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [reqName, setReqName] = useState('');
  const [reqDosage, setReqDosage] = useState('');
  const [reqTiming, setReqTiming] = useState('');
  const [reqNotes, setReqNotes] = useState('');
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [meds, doses, reqs] = await Promise.all([
        medicationService.getAll(user.id),
        scheduleService.getTodayDoses(user.id, profile),
        medicineRequestService.listForPatient(user.id),
      ]);
      setMedications(meds);
      setTodayDoses(doses);
      setRequests(reqs);
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    loadData();
    const onUpdated = () => loadData();
    window.addEventListener('medicare:data-updated', onUpdated);
    return () => window.removeEventListener('medicare:data-updated', onUpdated);
  }, [loadData]);

  const handleMarkTaken = async (doseId: string, medName: string) => {
    await scheduleService.markDose(doseId, 'taken', {
      source: 'manual',
      patientName: profile?.full_name,
    });
    setFeedback(`Marked ${medName} as Taken.`);
    loadData();
  };

  const handleRemindLater = async (doseId: string, medName: string) => {
    await notificationService.snoozeDose(doseId, REMINDER_INTERVAL_MINUTES);
    setFeedback(`Reminder set for ${medName} in ${REMINDER_INTERVAL_MINUTES} minutes.`);
    loadData();
  };

  const handleSkip = async (doseId: string, medName: string) => {
    await scheduleService.markDose(doseId, 'skipped', {
      source: 'manual',
      patientName: profile?.full_name,
    });
    setFeedback(`Skipped ${medName}. Your caregiver has been alerted.`);
    loadData();
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reqName.trim()) return;
    setSubmitting(true);
    try {
      await medicineRequestService.createRequest({
        patientId: user.id,
        patientName: profile?.full_name,
        medicine_name: reqName,
        dosage: reqDosage,
        timing_preference: reqTiming,
        notes: reqNotes,
        requested_via: 'button',
      });
      setReqName('');
      setReqDosage('');
      setReqTiming('');
      setReqNotes('');
      setShowRequestModal(false);
      setFeedback('Your medicine request was sent to your caregiver for review.');
      loadData();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-teal-700 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">My Medicines</h1>
          <p className="text-base text-slate-600 dark:text-stone-400 mt-1">
            Your active medicines, meal instructions, and today's doses.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => setShowRequestModal(true)}
            className="btn-primary flex items-center gap-2 text-base"
          >
            <PlusCircle size={20} />
            Request New Medicine
          </button>
          <Link to="/patient/voice" className="btn-secondary flex items-center gap-2 text-base">
            <Mic size={20} className="text-teal-700 dark:text-teal-400" />
            Ask by Voice
          </Link>
        </div>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 font-bold text-base flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback('')}>
            <X size={18} />
          </button>
        </div>
      )}

      {/* Simple Medicine Cards */}
      {medications.length === 0 ? (
        <div className="card text-center py-12 space-y-3">
          <p className="text-lg font-bold text-slate-800 dark:text-stone-100">
            No medicines added yet
          </p>
          <p className="text-base text-slate-600 dark:text-stone-400">
            Tap "Request New Medicine" to notify your caregiver, or ask your caregiver to set up your list.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {medications.map((med) => {
            const medDoses = todayDoses.filter((d) => d.schedule?.medication_id === med.id);
            const nextPending = medDoses.find((d) => d.status === 'pending');
            const latestDose = nextPending || medDoses[0];

            const statusLabel = !latestDose
              ? 'Scheduled'
              : latestDose.status === 'taken'
              ? 'Taken Today'
              : latestDose.status === 'skipped'
              ? 'Skipped Today'
              : latestDose.status === 'missed'
              ? 'Missed'
              : 'Pending';

            const statusBadgeClass =
              latestDose?.status === 'taken'
                ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                : latestDose?.status === 'missed'
                ? 'bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200'
                : 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200';

            return (
              <div key={med.id} className="card space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-3xl shrink-0">
                      {formIcons[med.form] || '💊'}
                    </div>
                    <div>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                        {med.medicine_name}
                      </h2>
                      <p className="text-base font-bold text-slate-700 dark:text-stone-200">
                        Dosage: {med.prescribed_dosage} · {med.form}
                      </p>
                      <div className="flex flex-wrap gap-2 mt-2 text-sm font-semibold">
                        {latestDose?.schedule?.scheduled_time && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-stone-800 text-slate-800 dark:text-stone-200">
                            <Clock size={15} />
                            Next dose: {formatTime12h(latestDose.schedule.scheduled_time)}
                          </span>
                        )}
                        {latestDose?.schedule?.meal_relation &&
                          latestDose.schedule.meal_relation !== 'any' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-stone-800 text-slate-800 dark:text-stone-200 capitalize">
                              <Utensils size={15} />
                              {latestDose.schedule.meal_relation.replace(/_/g, ' ')}
                            </span>
                          )}
                      </div>
                      {med.instructions && (
                        <p className="text-base text-slate-600 dark:text-stone-300 mt-2">
                          {med.instructions}
                        </p>
                      )}
                    </div>
                  </div>

                  <span
                    className={`self-start px-3.5 py-1.5 rounded-xl text-sm font-extrabold ${statusBadgeClass}`}
                  >
                    {statusLabel}
                  </span>
                </div>

                {nextPending && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-200 dark:border-stone-800">
                    <button
                      onClick={() => handleMarkTaken(nextPending.id, med.medicine_name)}
                      className="btn-success flex items-center justify-center gap-2 text-base"
                    >
                      <Check size={20} />
                      Mark as Taken
                    </button>
                    <button
                      onClick={() => handleRemindLater(nextPending.id, med.medicine_name)}
                      className="btn-secondary flex items-center justify-center gap-2 text-base"
                    >
                      <Clock size={18} />
                      Remind Me Later
                    </button>
                    <button
                      onClick={() => handleSkip(nextPending.id, med.medicine_name)}
                      className="btn-warning flex items-center justify-center gap-2 text-base"
                    >
                      <X size={18} />
                      Skip Medicine
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Medicine Addition Request Status */}
      {requests.length > 0 && (
        <div className="card space-y-3">
          <h2 className="section-title">Your Medicine Addition Requests</h2>
          <div className="space-y-2.5">
            {requests.map((req) => (
              <div
                key={req.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white text-base">
                    {req.medicine_name} {req.dosage ? `(${req.dosage})` : ''}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-stone-400">
                    Requested {new Date(req.created_at).toLocaleDateString()} · via {req.requested_via}
                    {req.review_notes ? ` · Note: ${req.review_notes}` : ''}
                  </p>
                </div>
                <span
                  className={`self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-sm font-bold ${
                    req.status === 'approved'
                      ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                      : req.status === 'rejected'
                      ? 'bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200'
                      : 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                  }`}
                >
                  {req.status === 'approved' ? (
                    <CheckCircle2 size={16} />
                  ) : req.status === 'rejected' ? (
                    <XCircle size={16} />
                  ) : (
                    <Hourglass size={16} />
                  )}
                  {req.status === 'pending'
                    ? 'Waiting for Caregiver'
                    : req.status === 'approved'
                    ? 'Approved & Active'
                    : 'Declined'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Request Medicine Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-700 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Request New Medicine
              </h2>
              <button onClick={() => setShowRequestModal(false)} className="p-2">
                <X size={20} />
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-stone-300">
              Your caregiver will review and approve the exact dosage and schedule before it becomes active.
            </p>
            <form onSubmit={handleRequestSubmit} className="space-y-3">
              <div>
                <label className="block text-sm font-bold mb-1">Medicine Name *</label>
                <input
                  type="text"
                  required
                  className="input-field"
                  placeholder="e.g., Vitamin D3"
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Dosage (if known)</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g., 1000 IU"
                  value={reqDosage}
                  onChange={(e) => setReqDosage(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">When do you take it?</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g., Morning after breakfast"
                  value={reqTiming}
                  onChange={(e) => setReqTiming(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Note for Caregiver</label>
                <textarea
                  rows={2}
                  className="input-field"
                  placeholder="e.g., Doctor prescribed today"
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                />
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary flex-1">
                  {submitting ? 'Sending...' : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
