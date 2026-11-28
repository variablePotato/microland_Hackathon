import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { offlineService } from '@/services/offline';
import type { Profile } from '@/types';

const DEMO_MODE_KEY = 'medicare_demo_mode';
const DEMO_USER_KEY = 'medicare_demo_user';
const BIO_UNLOCKED_KEY = 'medicare_bio_unlocked';

interface SignUpResult {
  requiresEmailConfirmation: boolean;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  isDemoMode: boolean;
  signUp: (email: string, password: string, fullName: string, role: 'patient' | 'caregiver') => Promise<SignUpResult>;
  signIn: (email: string, password: string) => Promise<void>;
  enterDemoMode: (role?: 'patient' | 'caregiver') => void;
  verifyPassword: (password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function clearAuthSessionStorage() {
  sessionStorage.removeItem(BIO_UNLOCKED_KEY);
  sessionStorage.removeItem(DEMO_MODE_KEY);
  localStorage.removeItem(DEMO_USER_KEY);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (!error && data) {
        setProfile(data as Profile);
      }
    } catch (e) {
      console.warn('Profile fetch skipped or offline', e);
    }
  };

  useEffect(() => {
    // Only restore Demo Mode if the user explicitly opted into it
    const explicitDemoActive = sessionStorage.getItem(DEMO_MODE_KEY) === 'true';
    const cachedDemo = localStorage.getItem(DEMO_USER_KEY);

    if (explicitDemoActive && cachedDemo) {
      try {
        const parsed = JSON.parse(cachedDemo);
        setUser(parsed.user);
        setProfile(parsed.profile);
        setIsDemoMode(true);
        setLoading(false);
        return;
      } catch {
        clearAuthSessionStorage();
      }
    } else if (cachedDemo && !explicitDemoActive) {
      // Remove legacy implicit demo cache so it never bypasses real auth
      localStorage.removeItem(DEMO_USER_KEY);
    }

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data: { session: activeSession } }) => {
        setSession(activeSession);
        setUser(activeSession?.user ?? null);
        setIsDemoMode(false);
        if (activeSession?.user) {
          fetchProfile(activeSession.user.id);
        }
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, activeSession) => {
      if (event === 'SIGNED_OUT' || !activeSession) {
        sessionStorage.removeItem(BIO_UNLOCKED_KEY);
        setSession(null);
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setIsDemoMode(false);
      setSession(activeSession);
      setUser(activeSession.user);
      await fetchProfile(activeSession.user.id);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    role: 'patient' | 'caregiver'
  ): Promise<SignUpResult> => {
    if (!isSupabaseConfigured) {
      throw new Error(
        'Supabase is not configured (.env missing). Please configure Supabase or choose Explicit Demo Mode on the login page.'
      );
    }

    clearAuthSessionStorage();
    setIsDemoMode(false);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim(), role } },
    });

    if (error) {
      throw new Error(error.message || 'Registration failed');
    }

    if (data.session && data.user) {
      setSession(data.session);
      setUser(data.user);
      await fetchProfile(data.user.id);
      return { requiresEmailConfirmation: false };
    }

    return { requiresEmailConfirmation: true };
  };

  const signIn = async (email: string, password: string): Promise<void> => {
    if (!isSupabaseConfigured) {
      throw new Error(
        'Supabase is not configured (.env missing). Use "Continue in Offline Demo Mode" to preview without a backend.'
      );
    }

    clearAuthSessionStorage();
    setIsDemoMode(false);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw new Error(error.message || 'Invalid email or password');
    }

    if (!data.session || !data.user) {
      throw new Error('Authentication did not return an active session');
    }

    setSession(data.session);
    setUser(data.user);
    await fetchProfile(data.user.id);
  };

  const enterDemoMode = (role: 'patient' | 'caregiver' = 'patient') => {
    const demoUser = {
      id: role === 'caregiver' ? 'demo-caregiver-1' : 'demo-user-1',
      email: role === 'caregiver' ? 'caregiver.demo@medicare.local' : 'patient.demo@medicare.local',
      app_metadata: {},
      user_metadata: { full_name: role === 'caregiver' ? 'Demo Caregiver' : 'Demo Senior Patient', role },
      aud: 'authenticated',
      created_at: new Date().toISOString(),
    } as unknown as User;

    const demoProfile: Profile = {
      id: demoUser.id,
      full_name: role === 'caregiver' ? 'Demo Caregiver' : 'Demo Senior Patient',
      role,
      theme: 'system',
      timezone: 'Asia/Kolkata',
      biometric_enabled: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    sessionStorage.removeItem(BIO_UNLOCKED_KEY);
    sessionStorage.setItem(DEMO_MODE_KEY, 'true');
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify({ user: demoUser, profile: demoProfile }));
    setSession(null);
    setUser(demoUser);
    setProfile(demoProfile);
    setIsDemoMode(true);
  };

  const verifyPassword = async (password: string): Promise<boolean> => {
    if (isDemoMode) {
      return false;
    }
    if (!isSupabaseConfigured || !user?.email) {
      return false;
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: user.email,
      password,
    });
    if (error || !data.session) {
      return false;
    }
    setSession(data.session);
    setUser(data.user);
    return true;
  };

  const signOut = async () => {
    clearAuthSessionStorage();
    await offlineService.clearUserCache().catch(() => {});
    if (isSupabaseConfigured) {
      await supabase.auth.signOut().catch(() => {});
    }
    setSession(null);
    setUser(null);
    setProfile(null);
    setIsDemoMode(false);
  };

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) return;
    // Never allow client-side role or id mutation
    const { role: _ignoredRole, id: _ignoredId, created_at: _ignoredCreated, ...safeUpdates } = updates;

    if (!isDemoMode && isSupabaseConfigured) {
      const { error } = await supabase
        .from('profiles')
        .update({ ...safeUpdates, updated_at: new Date().toISOString() })
        .eq('id', user.id);
      if (error) {
        throw new Error(error.message || 'Failed to update profile');
      }
    }

    setProfile((prev) => {
      const next = prev ? { ...prev, ...safeUpdates, updated_at: new Date().toISOString() } : null;
      if (next && isDemoMode) {
        localStorage.setItem(DEMO_USER_KEY, JSON.stringify({ user, profile: next }));
      }
      return next;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isDemoMode,
        signUp,
        signIn,
        enterDemoMode,
        verifyPassword,
        signOut,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
