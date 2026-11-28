import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
<<<<<<< HEAD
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
=======
  LayoutDashboard, Pill, Clock, History, Package, Bot, Users, User, X, Heart
>>>>>>> origin/production
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
<<<<<<< HEAD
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

export default function Sidebar({ isOpen, onClose, unreadAlerts = 0 }: SidebarProps) {
  const { portal } = useAuth();
  const isCaregiver = portal === 'caregiver';
  const navItems = isCaregiver ? caregiverNavItems : patientNavItems;
  const rootPath = isCaregiver ? '/caregiver' : '/patient';
=======
}

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/medicines', icon: Pill, label: 'Medicines' },
  { to: '/schedule', icon: Clock, label: 'Schedule' },
  { to: '/history', icon: History, label: 'History' },
  { to: '/refills', icon: Package, label: 'Refills' },
  { to: '/ai-assistant', icon: Bot, label: 'AI Assistant' },
  { to: '/caregiver', icon: Users, label: 'Caregiver' },
  { to: '/profile', icon: User, label: 'Profile' },
];

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { profile } = useAuth();
>>>>>>> origin/production

  return (
    <>
      {isOpen && (
<<<<<<< HEAD
        <div className="fixed inset-0 bg-slate-950/50 z-40 md:hidden" onClick={onClose} />
      )}

      <aside
        className={`fixed left-0 top-16 bottom-0 w-64 bg-white dark:bg-stone-900 border-r border-slate-200 dark:border-stone-800 z-40 transform transition-transform duration-200 ease-in-out ${
=======
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={onClose} />
      )}

      <aside
        className={`fixed left-0 top-16 bottom-0 w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 z-40 transform transition-transform duration-200 ease-in-out ${
>>>>>>> origin/production
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0`}
      >
        <div className="flex flex-col h-full">
<<<<<<< HEAD
          <div className="flex items-center justify-between px-4 pt-3 pb-1 md:hidden">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {isCaregiver ? 'Caregiver Portal' : 'Patient Companion'}
            </span>
            <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-stone-800">
=======
          <div className="flex justify-end p-2 md:hidden">
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
>>>>>>> origin/production
              <X size={20} />
            </button>
          </div>

<<<<<<< HEAD
          <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
=======
          <nav className="flex-1 px-3 py-2 space-y-1">
>>>>>>> origin/production
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
<<<<<<< HEAD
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
=======
                end={to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-medicare/10 text-medicare dark:bg-medicare/20'
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`
                }
              >
                <Icon size={20} />
                {label}
>>>>>>> origin/production
              </NavLink>
            ))}
          </nav>

<<<<<<< HEAD
          <div className="p-4 border-t border-slate-200 dark:border-stone-800">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-stone-400">
              <HeartPulse size={16} className="text-teal-700 dark:text-teal-400" />
              <span>{isCaregiver ? 'Caregiver Portal (/caregiver)' : 'Patient Portal (/patient)'}</span>
=======
          <div className="p-4 border-t border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <Heart size={14} className="text-red-400" />
              <span>MediCare v1.0 — {profile?.role === 'caregiver' ? 'Caregiver' : 'Patient'}</span>
>>>>>>> origin/production
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
