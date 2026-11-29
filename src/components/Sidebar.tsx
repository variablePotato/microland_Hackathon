import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  Home,
  Pill,
  Clock,
  Mic,
  User,
  LayoutDashboard,
  Users,
  BarChart3,
  Package,
  Bell,
  X,
  HeartPulse,
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  unreadAlerts?: number;
}

export const patientNavItems = [
  { to: '/patient', icon: Home, label: 'Home' },
  { to: '/patient/medicines', icon: Pill, label: 'My Medicines' },
  { to: '/patient/schedule', icon: Clock, label: 'Schedule' },
  { to: '/patient/voice', icon: Mic, label: 'Voice Assistant' },
  { to: '/patient/profile', icon: User, label: 'Profile' },
];

export const caregiverNavItems = [
  { to: '/caregiver', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/caregiver/patients', icon: Users, label: 'My Patients' },
  { to: '/caregiver/medicines', icon: Pill, label: 'Medicines' },
  { to: '/caregiver/schedule', icon: Clock, label: 'Schedule' },
  { to: '/caregiver/analytics', icon: BarChart3, label: 'Analytics' },
  { to: '/caregiver/refills', icon: Package, label: 'Refills' },
  { to: '/caregiver/alerts', icon: Bell, label: 'Alerts' },
  { to: '/caregiver/profile', icon: User, label: 'Profile & Settings' },
];

export const caregiverMobileNavItems = [
  { to: '/caregiver', icon: LayoutDashboard, label: 'Home' },
  { to: '/caregiver/patients', icon: Users, label: 'Patients' },
  { to: '/caregiver/medicines', icon: Pill, label: 'Medicines' },
  { to: '/caregiver/alerts', icon: Bell, label: 'Alerts' },
  { to: '/caregiver/profile', icon: User, label: 'Profile' },
];

export default function Sidebar({ isOpen, onClose, unreadAlerts = 0 }: SidebarProps) {
  const { portal } = useAuth();
  const isCaregiver = portal === 'caregiver';
  const navItems = isCaregiver ? caregiverNavItems : patientNavItems;
  const rootPath = isCaregiver ? '/caregiver' : '/patient';

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 bg-slate-950/50 z-40 md:hidden" onClick={onClose} />
      )}

      <aside
        className={`fixed left-0 top-16 bottom-0 w-64 bg-white dark:bg-stone-900 border-r border-slate-200 dark:border-stone-800 z-40 transform transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0`}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between px-4 pt-3 pb-1 md:hidden">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {isCaregiver ? 'Caregiver Portal' : 'Patient Companion'}
            </span>
            <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-stone-800">
              <X size={20} />
            </button>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === rootPath}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center justify-between px-4 py-3.5 rounded-xl text-base font-bold transition-colors ${
                    isActive
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-stone-800'
                  }`
                }
              >
                <span className="flex items-center gap-3.5">
                  <Icon size={22} />
                  {label}
                </span>
                {to === '/caregiver/alerts' && unreadAlerts > 0 && (
                  <span className="px-2 py-0.5 text-xs font-extrabold rounded-full bg-rose-600 text-white">
                    {unreadAlerts}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="p-4 border-t border-slate-200 dark:border-stone-800">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-stone-400">
              <HeartPulse size={16} className="text-teal-700 dark:text-teal-400" />
              <span>{isCaregiver ? 'Caregiver Portal (/caregiver)' : 'Patient Portal (/patient)'}</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
