import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
<<<<<<< HEAD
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
=======
import { biometricService } from '@/services/biometric';
import { Fingerprint, Lock, Mail } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('sharma.senior@gmail.com');
  const [password, setPassword] = useState('medicare123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { signIn } = useAuth();
>>>>>>> origin/production
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
<<<<<<< HEAD
      await signIn(email, password, activePortal);
      navigate(`/${activePortal}`);
    } catch (err: any) {
      setError(err.message || 'Sign in failed. Please check your email and password.');
=======
      await signIn(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Login failed');
>>>>>>> origin/production
    } finally {
      setLoading(false);
    }
  };

<<<<<<< HEAD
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
=======
  const handleBiometricLogin = async () => {
    const result = await biometricService.verify();
    if (result.verified) {
      await signIn('sharma.senior@gmail.com', 'medicare123');
      navigate('/');
    } else {
      setError(result.error || 'Biometric authentication was not recognized');
>>>>>>> origin/production
    }
  };

  return (
<<<<<<< HEAD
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
=======
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-900 dark:to-gray-800">
      <div className="card max-w-md w-full p-8 shadow-xl">
        <div className="text-center mb-8">
          <div className="inline-flex p-3 rounded-2xl bg-medicare/10 text-medicare text-3xl mb-3">
            💊
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Welcome to MediCare</h1>
          <p className="text-sm text-gray-500 mt-1">Elderly Medicine Adherence & Companion</p>
        </div>

        {error && (
          <div className="p-3 mb-4 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 rounded-xl border border-red-200">
>>>>>>> origin/production
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
<<<<<<< HEAD
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 text-slate-400" size={20} />
=======
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 text-gray-400" size={18} />
>>>>>>> origin/production
              <input
                type="email"
                required
                className="input-field pl-11"
<<<<<<< HEAD
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
=======
                value={email}
                onChange={e => setEmail(e.target.value)}
>>>>>>> origin/production
              />
            </div>
          </div>

          <div>
<<<<<<< HEAD
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 text-slate-400" size={20} />
=======
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 text-gray-400" size={18} />
>>>>>>> origin/production
              <input
                type="password"
                required
                className="input-field pl-11"
<<<<<<< HEAD
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
=======
                value={password}
                onChange={e => setPassword(e.target.value)}
>>>>>>> origin/production
              />
            </div>
          </div>

<<<<<<< HEAD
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
=======
          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-3 text-base flex justify-center items-center gap-2"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-5">
          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-gray-200 dark:border-gray-700"></div>
            <span className="flex-shrink mx-4 text-xs text-gray-400 uppercase tracking-wider">or fast unlock</span>
            <div className="flex-grow border-t border-gray-200 dark:border-gray-700"></div>
          </div>

          <button
            type="button"
            onClick={handleBiometricLogin}
            className="w-full mt-2 py-3 rounded-xl border-2 border-dashed border-medicare/50 hover:border-medicare text-medicare hover:bg-medicare/5 flex items-center justify-center gap-2 font-medium transition-all"
          >
            <Fingerprint size={22} />
            Biometric Fingerprint Login
          </button>
        </div>

        <p className="text-center text-sm text-gray-500 mt-6">
          Don't have an account?{' '}
          <Link to="/register" className="text-medicare font-medium hover:underline">
            Register here
          </Link>
        </p>
>>>>>>> origin/production
      </div>
    </div>
  );
}
