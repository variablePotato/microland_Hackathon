import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useCaregiverLinks } from '@/features/caregiver/useCaregiverLinks';
import { adherenceService } from '@/features/adherence/adherenceService';
import BiometricGateModal from '@/components/BiometricGateModal';
import type { CaregiverPermissionLevel, PatientComparisonSummary } from '@/types';
import { Users, UserPlus, CheckCircle2, Trash2, Shield, Copy, Check } from 'lucide-react';

export default function CaregiverPatients() {
  const { user, profile, selectedPatientId, setSelectedPatientId } = useAuth();
  const { links, loading, requestPatientById, removeLink } = useCaregiverLinks();
  const navigate = useNavigate();

  const [patientIdInput, setPatientIdInput] = useState('');
  const [reqLevel, setReqLevel] = useState<CaregiverPermissionLevel>('secondary');
  const [comparisons, setComparisons] = useState<PatientComparisonSummary[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [pendingSwitchId, setPendingSwitchId] = useState<string | null>(null);

  const loadSummaries = useCallback(async () => {
    if (!user) return;
    const data = await adherenceService.getPatientComparison(user.id, 7);
    setComparisons(data);
  }, [user]);

  useEffect(() => {
    loadSummaries();
  }, [loadSummaries, links]);

  const handleRequestPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      await requestPatientById(patientIdInput.trim(), reqLevel);
      setPatientIdInput('');
      setStatusMsg(
        'Connection request sent! Access will remain locked until the patient approves it.'
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not send connection request.');
    }
  };

  const handleSelectPatient = (patientId: string) => {
    if (profile?.biometric_enabled || profile?.pin_hash) {
      setPendingSwitchId(patientId);
    } else {
      setSelectedPatientId(patientId);
      navigate('/caregiver');
    }
  };

  const approvedLinks = links.filter(
    (l) => l.caregiver_id === user?.id && l.permission_status === 'approved'
  );
  const pendingLinks = links.filter(
    (l) => l.caregiver_id === user?.id && l.permission_status === 'pending'
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">My Connected Patients</h1>
          <p className="text-base text-slate-600 dark:text-stone-400 mt-1">
            Switch between authorized patients, view permissions, or request a new patient link.
          </p>
        </div>

        {profile?.caregiver_code && (
          <div className="card py-2.5 px-4 flex items-center gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase text-slate-500">Your Caregiver ID</p>
              <p className="font-mono font-extrabold text-teal-800 dark:text-teal-300">
                {profile.caregiver_code}
              </p>
            </div>
            <button
              onClick={() => {
                navigator.clipboard.writeText(profile.caregiver_code!);
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 1800);
              }}
              className="p-2 rounded-xl bg-slate-100 dark:bg-stone-800"
              title="Copy Caregiver ID"
            >
              {copiedCode ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
            </button>
          </div>
        )}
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

      {/* Request Connection to Patient */}
      <div className="card space-y-3">
        <h2 className="section-title flex items-center gap-2">
          <UserPlus className="text-teal-700" size={20} /> Request Patient Connection
        </h2>
        <p className="text-sm text-slate-600 dark:text-stone-400">
          Share your Caregiver ID ({profile?.caregiver_code || 'CG-XXXXXX'}) with a patient, or enter their Patient ID below to send an approval request.
        </p>
        <form onSubmit={handleRequestPatient} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            required
            className="input-field flex-1 font-mono text-sm"
            placeholder="Enter Patient ID (UUID)"
            value={patientIdInput}
            onChange={(e) => setPatientIdInput(e.target.value)}
          />
          <select
            className="input-field sm:w-44"
            value={reqLevel}
            onChange={(e) => setReqLevel(e.target.value as CaregiverPermissionLevel)}
          >
            <option value="primary">Primary</option>
            <option value="secondary">Secondary</option>
            <option value="read_only">Read-only</option>
          </select>
          <button type="submit" className="btn-primary">
            Send Request
          </button>
        </form>
      </div>

      {/* Connected Patients */}
      <div className="space-y-3">
        <h2 className="section-title flex items-center gap-2">
          <Users size={20} className="text-teal-700" /> Authorized Patients ({approvedLinks.length})
        </h2>

        {loading ? (
          <p className="text-sm text-slate-500">Loading patients...</p>
        ) : approvedLinks.length === 0 ? (
          <div className="card text-center py-10 text-slate-500">
            No approved patients yet. Ask your patient to connect using your Caregiver ID.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {approvedLinks.map((link) => {
              const summary = comparisons.find((c) => c.patientId === link.patient_id);
              const isSelected = selectedPatientId === link.patient_id;
              return (
                <div
                  key={link.id}
                  className={`card space-y-4 border-2 ${
                    isSelected
                      ? 'border-teal-700'
                      : 'border-slate-200 dark:border-stone-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                          {link.patient?.full_name || 'Patient'}
                        </h3>
                        {isSelected && (
                          <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-900 text-xs font-extrabold">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 dark:text-stone-400 capitalize flex items-center gap-1 mt-1">
                        <Shield size={14} className="text-teal-700" />
                        Permission: {link.permission_level.replace('_', ' ')}
                      </p>
                    </div>
                    <button
                      onClick={() => removeLink(link.id)}
                      className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      title="Disconnect patient"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>

                  {summary && (
                    <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-stone-800 text-center">
                      <div>
                        <p className="text-xs text-slate-500 font-bold">7d Adherence</p>
                        <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                          {summary.adherencePercent}%
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 font-bold">Missed</p>
                        <p className="text-lg font-extrabold text-rose-700 dark:text-rose-400">
                          {summary.missedCount}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 font-bold">Low Stock</p>
                        <p className="text-lg font-extrabold text-amber-700 dark:text-amber-400">
                          {summary.lowStockCount}
                        </p>
                      </div>
                    </div>
                  )}

                  <button
                    onClick={() => handleSelectPatient(link.patient_id)}
                    className={isSelected ? 'btn-secondary w-full' : 'btn-primary w-full'}
                  >
                    <span className="inline-flex items-center gap-2">
                      <CheckCircle2 size={18} />
                      {isSelected ? 'Currently Viewing' : 'Manage This Patient'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {pendingLinks.length > 0 && (
        <div className="card space-y-2">
          <h3 className="section-title text-base">Pending Patient Approvals</h3>
          {pendingLinks.map((l) => (
            <div
              key={l.id}
              className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 flex items-center justify-between"
            >
              <span className="text-sm font-bold">
                {l.patient?.full_name || l.patient_id} — Waiting for patient approval
              </span>
              <button
                onClick={() => removeLink(l.id)}
                className="text-xs font-bold text-rose-700 hover:underline"
              >
                Cancel
              </button>
            </div>
          ))}
        </div>
      )}

      {pendingSwitchId && (
        <BiometricGateModal
          mode="action_confirm"
          actionDescription="Authenticate to switch patient accounts."
          onSuccess={() => {
            setSelectedPatientId(pendingSwitchId);
            setPendingSwitchId(null);
            navigate('/caregiver');
          }}
          onCancel={() => setPendingSwitchId(null)}
        />
      )}
    </div>
  );
}
