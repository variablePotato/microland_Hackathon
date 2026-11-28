import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { isSupabaseConfigured } from '@/services/supabase';
import { Lock, Mail, HeartPulse, UserCheck, Users } from 'lucide-react';
import type { UserRole } from '@/types';

interface LoginProps {
  portal?: UserRole;
}

export default function Login({ portal }: LoginProps) {
  const { portal: detectedPortal, signIn } = useAuth();
  const activePortal = portal || detectedPortal;
  const isCaregiver = activePortal === 'caregiver';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signIn(email, password, activePortal);
      navigate(`/${activePortal}`);
    } catch (err: any) {
      setError(err.message || 'Sign in failed. Please check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    setLoading(true);
    setError('');
    try {
      await signIn(
        isCaregiver ? 'rahul.caregiver@gmail.com' : 'sharma.senior@gmail.com',
        'medicare123',
        activePortal
      );
      navigate(`/${activePortal}`);
    } catch (err: any) {
      setError(err.message || 'Demo sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#f8faf9] dark:bg-stone-950">
      <div className="card max-w-md w-full p-7 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-700 text-white flex items-center justify-center">
            <HeartPulse size={30} />
          </div>
          <span className="inline-block px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 text-xs font-extrabold uppercase tracking-wider">
            {isCaregiver ? 'Caregiver Portal · /caregiver' : 'Patient Portal · /patient'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {isCaregiver ? 'Caregiver Sign In' : 'Patient Sign In'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-stone-300">
            Session is isolated to this portal so both portals can run side-by-side in separate tabs.
          </p>
        </div>

        {error && (
          <div className="p-3.5 text-sm font-semibold text-rose-800 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-200 rounded-xl border border-rose-300 dark:border-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 text-slate-400" size={20} />
              <input
                type="email"
                required
                className="input-field pl-11"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 text-slate-400" size={20} />
              <input
                type="password"
                required
                className="input-field pl-11"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full text-lg">
            {loading ? 'Signing in...' : `Sign In to ${isCaregiver ? 'Caregiver' : 'Patient'} Portal`}
          </button>
        </form>

        {!isSupabaseConfigured && (
          <div className="pt-4 border-t border-slate-200 dark:border-stone-800 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 text-center">
              Quick Demo Access (Local Mode)
            </p>
            <button
              type="button"
              onClick={handleDemoSignIn}
              disabled={loading}
              className="btn-secondary w-full text-base flex items-center justify-center gap-2"
            >
              {isCaregiver ? (
                <>
                  <Users size={18} className="text-teal-700" />
                  Sign In as Demo Caregiver (Rahul Sharma)
                </>
              ) : (
                <>
                  <UserCheck size={18} className="text-teal-700" />
                  Sign In as Demo Patient (Ramesh Sharma)
                </>
              )}
            </button>
          </div>
        )}

        <div className="text-center space-y-2 text-sm text-slate-600 dark:text-stone-400">
          <p>
            New here?{' '}
            <Link
              to={`/${activePortal}/register`}
              className="text-teal-700 dark:text-teal-400 font-bold hover:underline"
            >
              Create {isCaregiver ? 'Caregiver' : 'Patient'} account
            </Link>
          </p>
          <p>
            Need the other portal?{' '}
            <Link
              to={isCaregiver ? '/patient/login' : '/caregiver/login'}
              className="text-teal-700 dark:text-teal-400 font-bold hover:underline"
            >
              Go to {isCaregiver ? 'Patient Portal (/patient)' : 'Caregiver Portal (/caregiver)'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
