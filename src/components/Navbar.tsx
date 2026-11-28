import React from 'react';
<<<<<<< HEAD
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  Menu,
  Sun,
  Moon,
  Monitor,
  Bell,
  LogOut,
  HeartPulse,
  Lock,
  Users,
} from 'lucide-react';
import type { CaregiverLink } from '@/types';

interface NavbarProps {
  onMenuToggle: () => void;
  connectedPatients?: CaregiverLink[];
  unreadAlerts?: number;
}

export default function Navbar({
  onMenuToggle,
  connectedPatients = [],
  unreadAlerts = 0,
}: NavbarProps) {
  const { portal, profile, signOut, lockApp, selectedPatientId, setSelectedPatientId } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const isCaregiver = portal === 'caregiver';
  const homePath = isCaregiver ? '/caregiver' : '/patient';

  const handleSignOut = async () => {
    await signOut();
    navigate(`/${portal}/login`);
  };

  const themeIcon =
    theme === 'light' ? <Sun size={20} /> : theme === 'dark' ? <Moon size={20} /> : <Monitor size={20} />;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white dark:bg-stone-900 border-b border-slate-200 dark:border-stone-800 h-16">
=======
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Menu, Sun, Moon, Monitor, Bell, LogOut } from 'lucide-react';

interface NavbarProps {
  onMenuToggle: () => void;
}

export default function Navbar({ onMenuToggle }: NavbarProps) {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const themeIcon = theme === 'light' ? <Sun size={20} /> : theme === 'dark' ? <Moon size={20} /> : <Monitor size={20} />;

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 h-16">
>>>>>>> origin/production
      <div className="flex items-center justify-between h-full px-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onMenuToggle}
<<<<<<< HEAD
            className="md:hidden p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-stone-800 text-slate-800 dark:text-stone-100"
            aria-label="Open navigation menu"
          >
            <Menu size={24} />
          </button>
          <Link to={homePath} className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center">
              <HeartPulse size={20} />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
                MediCare
              </h1>
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                {isCaregiver ? 'Caregiver Portal' : 'Patient Portal'}
              </p>
            </div>
          </Link>
        </div>

        {isCaregiver && connectedPatients.length > 0 && (
          <div className="hidden lg:flex items-center gap-2 bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 rounded-xl px-3 py-1.5">
            <Users size={16} className="text-teal-700 dark:text-teal-400 shrink-0" />
            <span className="text-xs font-bold text-slate-500 dark:text-stone-400">Patient:</span>
            <select
              value={selectedPatientId || ''}
              onChange={(e) => setSelectedPatientId(e.target.value || null)}
              className="bg-transparent text-sm font-bold text-slate-900 dark:text-white outline-none cursor-pointer"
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

        <div className="flex items-center gap-1.5 sm:gap-2">
          {isCaregiver && (
            <Link
              to="/caregiver/alerts"
              className="relative p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-stone-800 text-slate-700 dark:text-stone-200"
              title="Caregiver Alerts"
            >
              <Bell size={20} />
              {unreadAlerts > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                  {unreadAlerts}
                </span>
              )}
            </Link>
          )}

          {(profile?.biometric_enabled || profile?.pin_hash) && (
            <button
              onClick={lockApp}
              className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-stone-800 text-slate-700 dark:text-stone-200"
              title="Lock session"
            >
              <Lock size={20} />
            </button>
          )}

          <button
            onClick={toggleTheme}
            className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-stone-800 text-slate-700 dark:text-stone-200"
=======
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
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300"
>>>>>>> origin/production
            title={`Theme: ${theme}`}
          >
            {themeIcon}
          </button>
<<<<<<< HEAD

          <div className="hidden sm:flex items-center gap-2 ml-1 pl-3 border-l border-slate-200 dark:border-stone-700">
            <div className="w-8 h-8 rounded-full bg-teal-700/15 flex items-center justify-center text-teal-800 dark:text-teal-300 font-bold text-sm">
              {profile?.full_name?.charAt(0) || 'U'}
            </div>
            <span className="text-sm font-bold text-slate-800 dark:text-stone-200 max-w-[130px] truncate">
              {profile?.full_name || 'User'}
            </span>
          </div>

          <button
            onClick={handleSignOut}
            className="p-2.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-900/20 text-slate-700 dark:text-stone-200 hover:text-rose-700"
=======
          <button className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 relative">
            <Bell size={20} />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
          </button>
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
>>>>>>> origin/production
            title="Sign out"
          >
            <LogOut size={20} />
          </button>
        </div>
      </div>
<<<<<<< HEAD
    </header>
=======
    </nav>
>>>>>>> origin/production
  );
}
