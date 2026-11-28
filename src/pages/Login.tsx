import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { biometricService } from '@/services/biometric';
import { Fingerprint, Lock, Mail } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('sharma.senior@gmail.com');
  const [password, setPassword] = useState('medicare123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signIn(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleBiometricLogin = async () => {
    const result = await biometricService.verify();
    if (result.verified) {
      await signIn('sharma.senior@gmail.com', 'medicare123');
      navigate('/');
    } else {
      setError(result.error || 'Biometric authentication was not recognized');
    }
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

        {error && (
          <div className="p-3 mb-4 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 rounded-xl border border-red-200">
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
                value={email}
                onChange={e => setEmail(e.target.value)}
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
                value={password}
                onChange={e => setPassword(e.target.value)}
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
      </div>
    </div>
  );
}
