import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { HeartPulse, User, Users } from 'lucide-react';
import type { UserRole } from '@/types';

interface RegisterProps {
  portal?: UserRole;
}

export default function Register({ portal }: RegisterProps) {
  const { portal: detectedPortal, signUp } = useAuth();
  const activePortal = portal || detectedPortal;
  const [role, setRole] = useState<UserRole>(activePortal);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signUp(email, password, fullName.trim(), role);
      navigate(`/${role}`);
    } catch (err: any) {
      setError(err.message || 'Registration failed');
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
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Create {role === 'caregiver' ? 'Caregiver' : 'Patient'} Account
          </h1>
          <p className="text-sm text-slate-600 dark:text-stone-300">
            Endpoint: /{role}/register
          </p>
        </div>

        {error && (
          <div className="p-3.5 text-sm font-semibold text-rose-800 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-200 rounded-xl border border-rose-300 dark:border-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200 mb-1.5">
              Account Role
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('patient')}
                className={`py-3 px-3 rounded-xl border-2 font-bold text-base flex items-center justify-center gap-2 transition-colors ${
                  role === 'patient'
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200'
                    : 'border-slate-200 dark:border-stone-700 text-slate-600 dark:text-stone-300'
                }`}
              >
                <User size={20} />
                Patient
              </button>
              <button
                type="button"
                onClick={() => setRole('caregiver')}
                className={`py-3 px-3 rounded-xl border-2 font-bold text-base flex items-center justify-center gap-2 transition-colors ${
                  role === 'caregiver'
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200'
                    : 'border-slate-200 dark:border-stone-700 text-slate-600 dark:text-stone-300'
                }`}
              >
                <Users size={20} />
                Caregiver
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              className="input-field"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Ramesh Sharma"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              className="input-field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200 mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              className="input-field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full text-lg mt-2">
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-base text-slate-600 dark:text-stone-400">
          Already registered?{' '}
          <Link
            to={`/${role}/login`}
            className="text-teal-700 dark:text-teal-400 font-bold hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
