import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { medicationService } from '@/features/medication/medicationService';
import { notificationService } from '@/services/notifications';
import type { DoseLog, Medication } from '@/types';
import { Menu, Sun, Moon, Monitor, Bell, LogOut, Clock, AlertTriangle, BellRing } from 'lucide-react';
import SOSButton from './SOSButton';

interface NavbarProps {
  onMenuToggle: () => void;
}

export default function Navbar({ onMenuToggle }: NavbarProps) {
  const { user, profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [pendingDoses, setPendingDoses] = useState<DoseLog[]>([]);
  const [lowStock, setLowStock] = useState<Medication[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const loadAlerts = async () => {
    if (!user) return;
    const [doses, low] = await Promise.all([
      scheduleService.getTodayDoses(user.id),
      medicationService.getLowStock(user.id),
    ]);
    setPendingDoses(doses.filter((d) => d.status === 'pending'));
    setLowStock(low);
  };

  useEffect(() => {
    loadAlerts();
  }, [user, open]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const totalAlerts = pendingDoses.length + lowStock.length;
  const themeIcon = theme === 'light' ? <Sun size={20} /> : theme === 'dark' ? <Moon size={20} /> : <Monitor size={20} />;

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 h-16">
      <div className="flex items-center justify-between h-full px-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onMenuToggle}
            className="md:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
          >
            <Menu size={22} />
          </button>
          <div className="flex items-center gap-2">
            <span className="text-2xl">💊</span>
            <h1 className="text-xl font-bold text-medicare">MediCare</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <SOSButton />
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300"
            title={`Theme: ${theme}`}
          >
            {themeIcon}
          </button>

          {/* Notifications Bell + Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 relative"
              title="Notifications"
            >
              <Bell size={20} />
              {totalAlerts > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
              )}
            </button>

            {open && (
              <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 p-4 z-50 space-y-3">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-700 pb-2">
                  <span className="font-semibold text-sm text-gray-900 dark:text-white">
                    Reminders & Alerts ({totalAlerts})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      notificationService.triggerInstantPing(
                        '💊 MediCare Alert',
                        pendingDoses[0]?.schedule?.medication
                          ? `Next dose: ${pendingDoses[0].schedule.medication.medicine_name} at ${pendingDoses[0].schedule.scheduled_time}`
                          : 'Your medication notifications are active!'
                      )
                    }
                    className="text-xs text-medicare hover:underline flex items-center gap-1"
                  >
                    <BellRing size={12} /> Ping
                  </button>
                </div>

                <div className="max-h-64 overflow-y-auto space-y-2">
                  {pendingDoses.map((dose) => (
                    <button
                      key={dose.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate('/schedule');
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 flex items-start gap-2.5 transition-colors"
                    >
                      <Clock size={16} className="text-blue-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-gray-900 dark:text-white">
                          {dose.schedule?.medication?.medicine_name || 'Medication'} ({dose.schedule?.scheduled_time})
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          Pending dose today — tap to mark taken
                        </p>
                      </div>
                    </button>
                  ))}

                  {lowStock.map((med) => (
                    <button
                      key={med.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate('/refills');
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/30 flex items-start gap-2.5 transition-colors"
                    >
                      <AlertTriangle size={16} className="text-amber-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-gray-900 dark:text-white">
                          Low stock: {med.medicine_name}
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          Only {med.quantity_remaining} left — tap to refill
                        </p>
                      </div>
                    </button>
                  ))}

                  {totalAlerts === 0 && (
                    <p className="text-xs text-gray-500 text-center py-4">
                      All caught up! No pending doses or low-stock alerts.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-2 ml-2 pl-2 border-l border-gray-200 dark:border-gray-700">
            <div className="w-8 h-8 rounded-full bg-medicare/20 flex items-center justify-center text-medicare font-semibold text-sm">
              {profile?.full_name?.charAt(0) || 'U'}
            </div>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300 max-w-[120px] truncate">
              {profile?.full_name || 'User'}
            </span>
          </div>
          <button
            onClick={signOut}
            className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-600 dark:text-gray-300 hover:text-red-500"
            title="Sign out"
          >
            <LogOut size={20} />
          </button>
        </div>
      </div>
    </nav>
  );
}
