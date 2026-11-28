import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
<<<<<<< HEAD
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
=======

export default function Register() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'patient' | 'caregiver'>('patient');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { signUp } = useAuth();
>>>>>>> origin/production
  const navigate = useNavigate();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
<<<<<<< HEAD
      await signUp(email, password, fullName.trim(), role);
      navigate(`/${role}`);
=======
      await signUp(email, password, fullName, role);
      navigate('/');
>>>>>>> origin/production
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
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
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Create {role === 'caregiver' ? 'Caregiver' : 'Patient'} Account
          </h1>
          <p className="text-sm text-slate-600 dark:text-stone-300">
            Endpoint: /{role}/register
          </p>
        </div>

        {error && (
          <div className="p-3.5 text-sm font-semibold text-rose-800 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-200 rounded-xl border border-rose-300 dark:border-rose-800">
=======
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-900 dark:to-gray-800">
      <div className="card max-w-md w-full p-8 shadow-xl">
        <div className="text-center mb-6">
          <div className="inline-flex p-3 rounded-2xl bg-medicare/10 text-medicare text-3xl mb-3">
            💊
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Create Account</h1>
          <p className="text-sm text-gray-500 mt-1">Join MediCare Companion</p>
        </div>

        {error && (
          <div className="p-3 mb-4 text-sm text-red-600 bg-red-50 rounded-xl border border-red-200">
>>>>>>> origin/production
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
<<<<<<< HEAD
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
=======
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
>>>>>>> origin/production
              Full Name
            </label>
            <input
              type="text"
              required
              className="input-field"
              value={fullName}
<<<<<<< HEAD
              onChange={(e) => setFullName(e.target.value)}
=======
              onChange={e => setFullName(e.target.value)}
>>>>>>> origin/production
              placeholder="e.g., Ramesh Sharma"
            />
          </div>

          <div>
<<<<<<< HEAD
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200 mb-1.5">
=======
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Account Role
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('patient')}
                className={`py-2.5 rounded-xl border font-medium text-sm transition-all ${
                  role === 'patient'
                    ? 'border-medicare bg-medicare/10 text-medicare'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                }`}
              >
                👴 Patient / Senior
              </button>
              <button
                type="button"
                onClick={() => setRole('caregiver')}
                className={`py-2.5 rounded-xl border font-medium text-sm transition-all ${
                  role === 'caregiver'
                    ? 'border-medicare bg-medicare/10 text-medicare'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
                }`}
              >
                🤝 Caregiver
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
>>>>>>> origin/production
              Email Address
            </label>
            <input
              type="email"
              required
              className="input-field"
              value={email}
<<<<<<< HEAD
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
=======
              onChange={e => setEmail(e.target.value)}
>>>>>>> origin/production
            />
          </div>

          <div>
<<<<<<< HEAD
            <label className="block text-sm font-bold text-slate-700 dark:text-stone-200 mb-1.5">
=======
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
>>>>>>> origin/production
              Password
            </label>
            <input
              type="password"
              required
<<<<<<< HEAD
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
=======
              className="input-field"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-3 text-base mt-2"
          >
            {loading ? 'Creating...' : 'Register Account'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-6">
          Already registered?{' '}
          <Link to="/login" className="text-medicare font-medium hover:underline">
>>>>>>> origin/production
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
