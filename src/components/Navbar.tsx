import React from 'react';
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
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300"
            title={`Theme: ${theme}`}
          >
            {themeIcon}
          </button>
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
            title="Sign out"
          >
            <LogOut size={20} />
          </button>
        </div>
      </div>
    </nav>
  );
}
