import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { medicationService } from '@/features/medication/medicationService';
import { adherenceService, computeAdherenceMetrics } from '@/features/adherence/adherenceService';
import { medicineRequestService } from '@/features/requests/medicineRequestService';
import { appNotificationService } from '@/features/notifications/appNotificationService';
import AdherenceChart from '@/components/AdherenceChart';
import BiometricGateModal from '@/components/BiometricGateModal';
import type {
  AdherenceData,
  AppNotification,
  CaregiverLink,
  DoseLog,
  Medication,
  MedicineRequest,
} from '@/types';
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Bell,
  Package,
  ClipboardPlus,
  ChevronRight,
  Activity,
} from 'lucide-react';

export default function CaregiverDashboard() {
  const { user, profile, selectedPatientId, setSelectedPatientId } = useAuth();
  const [patients, setPatients] = useState<CaregiverLink[]>([]);
  const [todayDoses, setTodayDoses] = useState<DoseLog[]>([]);
  const [lowStockMeds, setLowStockMeds] = useState<Medication[]>([]);
  const [pendingRequests, setPendingRequests] = useState<MedicineRequest[]>([]);
  const [alerts, setAlerts] = useState<AppNotification[]>([]);
  const [weeklyAdherence, setWeeklyAdherence] = useState<AdherenceData[]>([]);
  const [pendingSwitchPatientId, setPendingSwitchPatientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [links, reqs, notifs] = await Promise.all([
        caregiverService.getConnectedPatients(user.id),
        medicineRequestService.listForCaregiver(user.id),
        appNotificationService.listForUser(user.id),
      ]);
      setPatients(links);
      setPendingRequests(reqs.filter((r) => r.status === 'pending'));
      setAlerts(notifs.slice(0, 8));

      const activePid =
        selectedPatientId && links.some((l) => l.patient_id === selectedPatientId)
          ? selectedPatientId
          : links[0]?.patient_id || null;

      if (activePid) {
        const activeLink = links.find((l) => l.patient_id === activePid);
        const [doses, low, series] = await Promise.all([
          scheduleService.getTodayDoses(activePid, activeLink?.patient, user.id),
          medicationService.getLowStock(activePid, user.id),
          adherenceService.getWeeklyAdherence(activePid, user.id),
        ]);
        setTodayDoses(doses);
        setLowStockMeds(low);
        setWeeklyAdherence(series);
      } else {
        setTodayDoses([]);
        setLowStockMeds([]);
        setWeeklyAdherence([]);
      }
    } finally {
      setLoading(false);
    }
  }, [user, selectedPatientId]);

  useEffect(() => {
    loadData();
    const onUpdated = () => loadData();
    window.addEventListener('medicare:data-updated', onUpdated);
    window.addEventListener('medicare:notifications-updated', onUpdated);
    return () => {
      window.removeEventListener('medicare:data-updated', onUpdated);
      window.removeEventListener('medicare:notifications-updated', onUpdated);
    };
  }, [loadData]);

  const handlePatientSwitchRequest = (patientId: string) => {
    if (patientId === selectedPatientId) return;
    if (profile?.biometric_enabled || profile?.pin_hash) {
      setPendingSwitchPatientId(patientId);
    } else {
      setSelectedPatientId(patientId);
    }
  };

  const activeLink = patients.find((l) => l.patient_id === selectedPatientId) || patients[0];
  const metrics = computeAdherenceMetrics(todayDoses);
  const criticalAlerts = alerts.filter((a) => !a.acknowledged_at && a.severity === 'critical');

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-teal-700 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Caregiver Control Dashboard</h1>
          <p className="text-base text-slate-600 dark:text-stone-400 mt-1">
            {activeLink
              ? `Monitoring ${activeLink.patient?.full_name || 'Patient'} (${activeLink.permission_level.replace('_', ' ')})`
              : 'Connect a patient to begin monitoring medications and adherence.'}
          </p>
        </div>

        {patients.length > 0 && (
          <div className="flex items-center gap-2">
            <label className="text-sm font-bold text-slate-600 dark:text-stone-300">
              Active Patient:
            </label>
            <select
              value={activeLink?.patient_id || ''}
              onChange={(e) => handlePatientSwitchRequest(e.target.value)}
              className="input-field py-2 min-h-[42px] w-56 font-bold"
            >
              {patients.map((l) => (
                <option key={l.id} value={l.patient_id}>
                  {l.patient?.full_name || 'Patient'}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="card space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>Patients</span>
            <Users size={16} className="text-teal-700" />
          </div>
          <p className="text-2xl font-extrabold">{patients.length}</p>
          <p className="text-xs text-slate-500">Connected</p>
        </div>

        <div className="card space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>Today Adherence</span>
            <Activity size={16} className="text-emerald-700" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {metrics.adherencePercent}%
          </p>
          <p className="text-xs text-slate-500">
            {metrics.taken}/{metrics.total} doses
          </p>
        </div>

        <div className="card space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>Taken</span>
            <CheckCircle2 size={16} className="text-emerald-700" />
          </div>
          <p className="text-2xl font-extrabold">{metrics.taken}</p>
          <p className="text-xs text-slate-500">Confirmed today</p>
        </div>

        <div className="card space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>Missed / Skip</span>
            <AlertTriangle size={16} className="text-rose-700" />
          </div>
          <p className="text-2xl font-extrabold text-rose-700 dark:text-rose-400">
            {metrics.missed + metrics.skipped}
          </p>
          <p className="text-xs text-slate-500">
            {metrics.missed} missed · {metrics.skipped} skipped
          </p>
        </div>

        <div className="card space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>Upcoming</span>
            <Clock size={16} className="text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-amber-700 dark:text-amber-400">
            {metrics.pending}
          </p>
          <p className="text-xs text-slate-500">Pending today</p>
        </div>

        <div className="card space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>Low Stock</span>
            <Package size={16} className="text-rose-700" />
          </div>
          <p className="text-2xl font-extrabold">{lowStockMeds.length}</p>
          <p className="text-xs text-slate-500">Need refill</p>
        </div>
      </div>

      {/* Actionable Banners: Critical Alerts & Pending Requests */}
      {(criticalAlerts.length > 0 || pendingRequests.length > 0 || lowStockMeds.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {criticalAlerts.length > 0 && (
            <Link
              to="/caregiver/alerts"
              className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <Bell className="text-rose-700 shrink-0" size={24} />
                <div>
                  <p className="font-extrabold text-rose-950 dark:text-rose-100">
                    {criticalAlerts.length} Critical Alert(s)
                  </p>
                  <p className="text-xs text-rose-800 dark:text-rose-200">
                    Skipped or missed doses need review
                  </p>
                </div>
              </div>
              <ChevronRight size={18} className="text-rose-700" />
            </Link>
          )}

          {pendingRequests.length > 0 && (
            <Link
              to="/caregiver/medicines"
              className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <ClipboardPlus className="text-amber-700 shrink-0" size={24} />
                <div>
                  <p className="font-extrabold text-amber-950 dark:text-amber-100">
                    {pendingRequests.length} Medicine Request(s)
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-200">
                    Patient requested new medicine approval
                  </p>
                </div>
              </div>
              <ChevronRight size={18} className="text-amber-700" />
            </Link>
          )}

          {lowStockMeds.length > 0 && (
            <Link
              to="/caregiver/refills"
              className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <Package className="text-amber-700 shrink-0" size={24} />
                <div>
                  <p className="font-extrabold text-amber-950 dark:text-amber-100">
                    {lowStockMeds.length} Refill Alert(s)
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-200">
                    {lowStockMeds.map((m) => m.medicine_name).join(', ')}
                  </p>
                </div>
              </div>
              <ChevronRight size={18} className="text-amber-700" />
            </Link>
          )}
        </div>
      )}

      {/* Main Content: 7-Day Adherence Chart & Recent Activity / Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <AdherenceChart
            data={weeklyAdherence}
            title={`7-Day Adherence · ${activeLink?.patient?.full_name || 'Patient'}`}
          />
        </div>

        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Recent Notifications</h2>
            <Link to="/caregiver/alerts" className="text-sm font-bold text-teal-700 hover:underline">
              All Alerts
            </Link>
          </div>
          {alerts.length === 0 ? (
            <p className="text-sm text-slate-500">No recent alerts.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {alerts.map((a) => (
                <div
                  key={a.id}
                  className={`p-3 rounded-xl border text-sm ${
                    a.severity === 'critical'
                      ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800'
                      : a.severity === 'warning'
                      ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800'
                      : 'bg-slate-50 dark:bg-stone-800 border-slate-200 dark:border-stone-700'
                  }`}
                >
                  <p className="font-bold text-slate-900 dark:text-white">{a.title}</p>
                  <p className="text-xs text-slate-700 dark:text-stone-300 mt-0.5">{a.message}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {new Date(a.created_at).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {pendingSwitchPatientId && (
        <BiometricGateModal
          mode="action_confirm"
          actionDescription="Authenticate before switching to another patient's medical records."
          onSuccess={() => {
            setSelectedPatientId(pendingSwitchPatientId);
            setPendingSwitchPatientId(null);
          }}
          onCancel={() => setPendingSwitchPatientId(null)}
        />
      )}
    </div>
  );
}
