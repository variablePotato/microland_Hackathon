<<<<<<< HEAD
import React, { useEffect, useState, useCallback } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { appNotificationService } from '@/features/notifications/appNotificationService';
import { notificationService, REMINDER_INTERVAL_MINUTES } from '@/services/notifications';
import type { CaregiverLink, DoseLog } from '@/types';
import Navbar from './Navbar';
import Sidebar, { patientNavItems } from './Sidebar';
import OfflineBanner from './OfflineBanner';
import ReminderAlertModal from './ReminderAlertModal';
import VoiceCompanion from './VoiceCompanion';
=======
import React, { useState } from 'react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import OfflineBanner from './OfflineBanner';
>>>>>>> origin/production

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
<<<<<<< HEAD
  const { portal, user, profile, selectedPatientId } = useAuth();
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

        <main className="flex-1 p-4 md:p-6 lg:p-8 md:ml-64 mt-16 pb-28 md:pb-12">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>

      {!isCaregiver && (
        <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-white dark:bg-stone-900 border-t-2 border-slate-200 dark:border-stone-800 grid grid-cols-5 h-16">
          {patientNavItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/patient'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                  isActive
                    ? 'text-teal-700 dark:text-teal-300 bg-teal-50/60 dark:bg-teal-950/30'
                    : 'text-slate-600 dark:text-stone-400'
                }`
              }
            >
              <Icon size={20} />
              <span className="truncate max-w-full px-1">
                {label.replace('My ', '').replace(' Assistant', '')}
              </span>
            </NavLink>
          ))}
        </nav>
      )}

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
=======
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <OfflineBanner />
      <Navbar onMenuToggle={() => setSidebarOpen(!sidebarOpen)} />
      <div className="flex">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 p-4 md:p-6 lg:p-8 md:ml-64 mt-16">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
>>>>>>> origin/production
    </div>
  );
}
