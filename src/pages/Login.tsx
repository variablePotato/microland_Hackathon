import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { biometricService } from '@/services/biometric';
import { isSupabaseConfigured } from '@/services/supabase';
import { Fingerprint, Lock, Mail, PlayCircle } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { user, session, signIn, enterDemoMode } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signIn(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err?.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  const handleBiometricUnlock = async () => {
    setError('');
    if (!user && !session) {
      setError('Please sign in with your email and password first. Biometrics unlock an active signed-in session.');
      return;
    }

    const result = await biometricService.verify();
    if (result.verified) {
      sessionStorage.setItem('medicare_bio_unlocked', 'true');
      navigate('/');
    } else {
      setError(result.error || 'Biometric authentication failed. Please use your password.');
    }
  };

  const handleExplicitDemo = (role: 'patient' | 'caregiver') => {
    setError('');
    enterDemoMode(role);
    navigate('/');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-900 dark:to-gray-800">
      <div className="card max-w-md w-full p-8 shadow-xl">
        <div className="text-center mb-8">
          <div className="inline-flex p-3 rounded-2xl bg-medicare/10 text-medicare text-3xl mb-3">
            💊
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Welcome to MediCare</h1>
          <p className="text-sm text-gray-500 mt-1">Elderly Medicine Adherence & Companion</p>
        </div>

        {!isSupabaseConfigured && (
          <div className="p-3 mb-4 text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800">
            Backend not configured in this environment. Use Explicit Demo Mode below to preview locally.
          </div>
        )}

        {error && (
          <div className="p-3 mb-4 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 rounded-xl border border-red-200 dark:border-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 text-gray-400" size={18} />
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
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 text-gray-400" size={18} />
              <input
                type="password"
                required
                className="input-field pl-11"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-3 text-base flex justify-center items-center gap-2"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-5 space-y-2.5">
          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-gray-200 dark:border-gray-700"></div>
            <span className="flex-shrink mx-4 text-xs text-gray-400 uppercase tracking-wider">session & demo</span>
            <div className="flex-grow border-t border-gray-200 dark:border-gray-700"></div>
          </div>

          <button
            type="button"
            onClick={handleBiometricUnlock}
            className="w-full py-2.5 rounded-xl border-2 border-dashed border-medicare/50 hover:border-medicare text-medicare hover:bg-medicare/5 flex items-center justify-center gap-2 font-medium text-sm transition-all"
          >
            <Fingerprint size={20} />
            Unlock Active Session with Biometrics
          </button>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleExplicitDemo('patient')}
              className="btn-secondary py-2 px-3 text-xs flex items-center justify-center gap-1.5"
            >
              <PlayCircle size={15} />
              Demo (Patient)
            </button>
            <button
              type="button"
              onClick={() => handleExplicitDemo('caregiver')}
              className="btn-secondary py-2 px-3 text-xs flex items-center justify-center gap-1.5"
            >
              <PlayCircle size={15} />
              Demo (Caregiver)
            </button>
          </div>
        </div>

        <p className="text-center text-sm text-gray-500 mt-6">
          Don't have an account?{' '}
          <Link to="/register" className="text-medicare font-medium hover:underline">
            Register here
          </Link>
        </p>
      </div>
    </div>
  );
}
