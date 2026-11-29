import React, { useEffect, useState, useCallback } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { appNotificationService } from '@/features/notifications/appNotificationService';
import { notificationService, REMINDER_INTERVAL_MINUTES } from '@/services/notifications';
import type { CaregiverLink, DoseLog } from '@/types';
import Navbar from './Navbar';
import Sidebar, { patientNavItems, caregiverMobileNavItems } from './Sidebar';
import OfflineBanner from './OfflineBanner';
import ReminderAlertModal from './ReminderAlertModal';
import VoiceCompanion from './VoiceCompanion';
import { Users } from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { portal, user, profile, selectedPatientId, setSelectedPatientId } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dueDose, setDueDose] = useState<DoseLog | null>(null);
  const [reminderRound, setReminderRound] = useState(1);
  const [connectedPatients, setConnectedPatients] = useState<CaregiverLink[]>([]);
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  const isCaregiver = portal === 'caregiver';

  const notifyDataUpdated = useCallback(() => {
    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
  }, []);

  const refreshMeta = useCallback(async () => {
    if (!user) return;
    const count = await appNotificationService.getUnreadCount(user.id);
    setUnreadAlerts(count);
    if (isCaregiver) {
      const links = await caregiverService.getConnectedPatients(user.id);
      setConnectedPatients(links);
    }
  }, [user, isCaregiver]);

  useEffect(() => {
    if (!user) return;
    notificationService.requestPermission();
    refreshMeta();

    const onNotif = () => refreshMeta();
    const onData = () => refreshMeta();
    // Real-time cross-tab synchronization when Patient and Caregiver run in separate tabs!
    const onStorage = (e: StorageEvent) => {
      if (!e.key) return;
      if (
        e.key.includes('medicare_notifications') ||
        e.key.includes('medicare_dose_logs') ||
        e.key.includes('medicare_medications') ||
        e.key.includes('medicare_schedules') ||
        e.key.includes('medicare_medicine_requests') ||
        e.key.includes('medicare_caregiver_links')
      ) {
        window.dispatchEvent(new CustomEvent('medicare:data-updated'));
        window.dispatchEvent(new CustomEvent('medicare:notifications-updated'));
      }
    };

    window.addEventListener('medicare:notifications-updated', onNotif);
    window.addEventListener('medicare:data-updated', onData);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('medicare:notifications-updated', onNotif);
      window.removeEventListener('medicare:data-updated', onData);
      window.removeEventListener('storage', onStorage);
    };
  }, [user, refreshMeta]);

  useEffect(() => {
    if (!user || isCaregiver) return;
    scheduleService.getAllSchedules(user.id).then((schedules) => {
      notificationService.syncAllReminders(schedules, profile?.reminder_limit ?? 4);
    });
  }, [user, isCaregiver, profile?.reminder_limit]);

  useEffect(() => {
    if (!user || isCaregiver) return;

    const checkReminders = async () => {
      if (dueDose) return;
      const doses = await scheduleService.getTodayDoses(user.id, profile);
      const evaluation = await notificationService.evaluatePendingReminders(doses, profile);
      if (evaluation.dueDose) {
        setDueDose(evaluation.dueDose);
        setReminderRound(evaluation.reminderRound);
      }
    };

    checkReminders();
    const interval = setInterval(checkReminders, 15000);
    return () => clearInterval(interval);
  }, [user, isCaregiver, profile, dueDose]);

  const handleReminderTaken = async (doseId: string) => {
    await scheduleService.markDose(doseId, 'taken', {
      source: 'manual',
      patientName: profile?.full_name,
    });
    setDueDose(null);
    notifyDataUpdated();
  };

  const handleReminderSkipped = async (doseId: string) => {
    await scheduleService.markDose(doseId, 'skipped', {
      source: 'manual',
      patientName: profile?.full_name,
    });
    setDueDose(null);
    notifyDataUpdated();
  };

  const handleRemindLater = async (doseId: string, minutes = REMINDER_INTERVAL_MINUTES) => {
    await notificationService.snoozeDose(doseId, minutes);
    setDueDose(null);
    notifyDataUpdated();
  };

  const activePatientProfile =
    connectedPatients.find((l) => l.patient_id === selectedPatientId)?.patient || null;

  const mobileNavItems = isCaregiver ? caregiverMobileNavItems : patientNavItems;
  const mobileNavRoot = isCaregiver ? '/caregiver' : '/patient';

  return (
    <div className="min-h-screen bg-[#f8faf9] dark:bg-stone-950">
      <OfflineBanner />
      <Navbar
        onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
        connectedPatients={connectedPatients}
        unreadAlerts={unreadAlerts}
      />

      <div className="flex">
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          unreadAlerts={unreadAlerts}
        />

        <main className="flex-1 p-4 md:p-6 lg:p-8 md:ml-64 mt-16 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-12">
          <div className="max-w-7xl mx-auto">
            {isCaregiver && connectedPatients.length > 0 && (
              <div className="lg:hidden mb-4 flex items-center gap-2 bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-800 rounded-xl px-3 py-2.5 shadow-sm">
                <Users size={18} className="text-teal-700 dark:text-teal-400 shrink-0" />
                <span className="text-xs font-bold text-slate-500 dark:text-stone-400 shrink-0">
                  Patient:
                </span>
                <select
                  value={selectedPatientId || ''}
                  onChange={(e) => setSelectedPatientId(e.target.value || null)}
                  className="flex-1 min-w-0 bg-transparent text-sm font-bold text-slate-900 dark:text-white outline-none cursor-pointer truncate"
                  aria-label="Select patient"
                >
                  {connectedPatients.map((link) => (
                    <option key={link.id} value={link.patient_id} className="dark:bg-stone-900">
                      {link.patient?.full_name || 'Patient'} ({link.permission_level.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-white dark:bg-stone-900 border-t-2 border-slate-200 dark:border-stone-800 grid grid-cols-5 pb-safe">
        {mobileNavItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === mobileNavRoot}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center h-16 gap-0.5 text-[11px] font-bold touch-manipulation ${
                isActive
                  ? 'text-teal-700 dark:text-teal-300 bg-teal-50/60 dark:bg-teal-950/30'
                  : 'text-slate-600 dark:text-stone-400'
              }`
            }
          >
            <span className="relative">
              <Icon size={20} />
              {to === '/caregiver/alerts' && unreadAlerts > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-extrabold flex items-center justify-center">
                  {unreadAlerts}
                </span>
              )}
            </span>
            <span className="truncate max-w-full px-1">
              {label.replace('My ', '').replace(' Assistant', '')}
            </span>
          </NavLink>
        ))}
      </nav>

      {!isCaregiver && (
        <ReminderAlertModal
          dose={dueDose}
          reminderRound={reminderRound}
          language={profile?.preferred_language || 'en'}
          onMarkTaken={handleReminderTaken}
          onMarkSkipped={handleReminderSkipped}
          onRemindLater={handleRemindLater}
          onDismiss={() => setDueDose(null)}
        />
      )}

      <VoiceCompanion onDataChanged={notifyDataUpdated} targetPatient={activePatientProfile} />
    </div>
  );
}
