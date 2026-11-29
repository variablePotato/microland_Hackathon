import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import BiometricGateModal from '@/components/BiometricGateModal';
import type { UserRole } from '@/types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPortal: UserRole;
}

export default function ProtectedRoute({ children, requiredPortal }: ProtectedRouteProps) {
  const { user, profile, loading, biometricLocked } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8faf9] dark:bg-stone-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-teal-700 border-t-transparent rounded-full animate-spin" />
          <p className="text-base font-semibold text-slate-700 dark:text-stone-200">
            Loading MediCare...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/${requiredPortal}/login`} replace />;
  }

  if (biometricLocked) {
    return <BiometricGateModal mode="session_lock" />;
  }

  if (profile && profile.role !== requiredPortal) {
    return <Navigate to={`/${profile.role}`} replace />;
  }

  return <>{children}</>;
}
