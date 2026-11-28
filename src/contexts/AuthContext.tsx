<<<<<<< HEAD
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabase';
import { biometricService } from '@/services/biometric';
import { cacheKnownProfile, caregiverService } from '@/features/caregiver/caregiverService';
import {
  ensureOfflineDemoWorkspace,
  DEMO_PATIENT_ID,
  DEMO_CAREGIVER_ID,
} from '@/services/demoSeed';
import { generateCaregiverCode } from '@/utils/id';
import type { Profile, UserRole } from '@/types';

interface AuthContextType {
  portal: UserRole;
=======
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';
import type { Profile } from '@/types';

interface AuthContextType {
>>>>>>> origin/production
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
<<<<<<< HEAD
  biometricLocked: boolean;
  signUp: (email: string, password: string, fullName: string, role: UserRole) => Promise<void>;
  signIn: (email: string, password: string, expectedRole?: UserRole) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
  unlockWithBiometric: () => Promise<{ ok: boolean; error?: string }>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  setupPin: (pin: string) => Promise<void>;
  lockApp: () => void;
  selectedPatientId: string | null;
  setSelectedPatientId: (patientId: string | null) => void;
=======
  signUp: (email: string, password: string, fullName: string, role: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
>>>>>>> origin/production
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

<<<<<<< HEAD
function getDemoKey(portal: UserRole) {
  return `medicare_demo_user_v2_${portal}`;
}

const SELECTED_PATIENT_KEY = 'medicare_selected_patient_v2_caregiver';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const portal: UserRole = location.pathname.startsWith('/caregiver') ? 'caregiver' : 'patient';

=======
export function AuthProvider({ children }: { children: React.ReactNode }) {
>>>>>>> origin/production
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
<<<<<<< HEAD
  const [biometricLocked, setBiometricLocked] = useState(false);
  const [selectedPatientId, setSelectedPatientIdState] = useState<string | null>(() =>
    localStorage.getItem(SELECTED_PATIENT_KEY)
  );

  const setSelectedPatientId = useCallback((patientId: string | null) => {
    setSelectedPatientIdState(patientId);
    if (patientId) {
      localStorage.setItem(SELECTED_PATIENT_KEY, patientId);
    } else {
      localStorage.removeItem(SELECTED_PATIENT_KEY);
    }
  }, []);

  const fetchProfile = useCallback(
    async (userId: string, activePortal: UserRole, authUser?: User | null) => {
      try {
        const client = getSupabaseClient(activePortal);
        const { data, error } = await client
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        if (data) {
          let p = data as Profile;
          if (p.role === 'caregiver' && !p.caregiver_code) {
            const code = generateCaregiverCode();
            await client.from('profiles').update({ caregiver_code: code }).eq('id', userId);
            p = { ...p, caregiver_code: code };
          }
          setProfile(p);
          cacheKnownProfile(p);
          if (p.biometric_enabled) {
            setBiometricLocked(true);
          }
          return;
        }

        // If the profiles table exists but this user has no row yet (e.g. signed up before migrations ran), create it.
        if (!error && authUser) {
          const metaRole = (authUser.user_metadata?.role as UserRole) || activePortal;
          const newProfile: Partial<Profile> & { id: string } = {
            id: userId,
            full_name: authUser.user_metadata?.full_name || '',
            role: metaRole,
            caregiver_code: metaRole === 'caregiver' ? generateCaregiverCode() : undefined,
          };
          const { data: inserted } = await client
            .from('profiles')
            .upsert(newProfile, { onConflict: 'id' })
            .select()
            .maybeSingle();
          if (inserted) {
            const p = inserted as Profile;
            setProfile(p);
            cacheKnownProfile(p);
            return;
          }
        }
      } catch (e) {
        console.warn('Profile fetch skipped or offline', e);
      }

      // Fallback in-memory profile from auth metadata when public.profiles table is not yet created
      if (authUser) {
        const now = new Date().toISOString();
        const metaRole = (authUser.user_metadata?.role as UserRole) || activePortal;
        setProfile({
          id: userId,
          full_name: authUser.user_metadata?.full_name || '',
          role: metaRole,
          preferred_language: 'en',
          theme: 'light',
          timezone: 'Asia/Kolkata',
          biometric_enabled: false,
          quiet_hours_start: '22:00',
          quiet_hours_end: '07:00',
          reminder_limit: 4,
          grace_period_minutes: 60,
          created_at: now,
          updated_at: now,
        });
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setBiometricLocked(false);

    if (!isSupabaseConfigured) {
      ensureOfflineDemoWorkspace();
      const cached = localStorage.getItem(getDemoKey(portal));
      if (cached) {
        const parsed = JSON.parse(cached);
        if (active) {
          setUser(parsed.user);
          setProfile(parsed.profile);
          setBiometricLocked(Boolean(parsed.profile?.biometric_enabled));
        }
      } else if (active) {
        setUser(null);
        setProfile(null);
      }
      if (active) setLoading(false);
      return () => {
        active = false;
      };
    }

    const client = getSupabaseClient(portal);
    client.auth
      .getSession()
      .then(async ({ data: { session: s } }) => {
        if (!active) return;
        setSession(s);
        setUser(s?.user ?? null);
        if (s?.user) {
          await fetchProfile(s.user.id, portal, s.user);
        } else {
          setProfile(null);
        }
        if (active) setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange(async (_event, s) => {
      if (!active) return;
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        await fetchProfile(s.user.id, portal, s.user);
      } else {
        setProfile(null);
        setBiometricLocked(false);
      }
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [portal, fetchProfile]);

  useEffect(() => {
    if (!user || profile?.role !== 'caregiver' || portal !== 'caregiver') return;
    caregiverService.getConnectedPatients(user.id).then((links) => {
      if (links.length === 0) {
        setSelectedPatientId(null);
        return;
      }
      const validCurrent = links.some((l) => l.patient_id === selectedPatientId);
      if (!validCurrent) {
        setSelectedPatientId(links[0].patient_id);
      }
    });
  }, [user, profile?.role, portal, selectedPatientId, setSelectedPatientId]);

  const signUp = async (email: string, password: string, fullName: string, role: UserRole) => {
    if (isSupabaseConfigured) {
      const client = getSupabaseClient(role);
      const { data, error } = await client.auth.signUp({
=======

  const fetchProfile = async (userId: string) => {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (data) setProfile(data as Profile);
    } catch (e) {
      console.warn('Profile fetch skipped or offline', e);
    }
  };

  useEffect(() => {
    // Check initial local cache or dummy user if offline demo mode
    const cachedUser = localStorage.getItem('medicare_demo_user');
    if (cachedUser) {
      const parsed = JSON.parse(cachedUser);
      setUser(parsed.user);
      setProfile(parsed.profile);
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          await fetchProfile(session.user.id);
        } else {
          setProfile(null);
        }
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, fullName: string, role: string) => {
    try {
      const { error } = await supabase.auth.signUp({
>>>>>>> origin/production
        email,
        password,
        options: { data: { full_name: fullName, role } },
      });
      if (error) throw error;
<<<<<<< HEAD
      if (data.user) {
        await fetchProfile(data.user.id, role, data.user);
      }
      return;
    }

    ensureOfflineDemoWorkspace();
    const newId = crypto.randomUUID();
    const now = new Date().toISOString();
    const mockUser: any = { id: newId, email };
    const mockProfile: Profile = {
      id: newId,
      full_name: fullName,
      role,
      caregiver_code: role === 'caregiver' ? generateCaregiverCode() : undefined,
      preferred_language: 'en',
      theme: 'light',
      timezone: 'Asia/Kolkata',
      biometric_enabled: false,
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
      reminder_limit: 4,
      grace_period_minutes: 60,
      created_at: now,
      updated_at: now,
    };
    cacheKnownProfile(mockProfile);
    localStorage.setItem(getDemoKey(role), JSON.stringify({ user: mockUser, profile: mockProfile }));
    setUser(mockUser);
    setProfile(mockProfile);
    setBiometricLocked(false);
  };

  const signIn = async (email: string, password: string, expectedRole?: UserRole) => {
    const targetPortal = expectedRole || portal;

    if (isSupabaseConfigured) {
      const client = getSupabaseClient(targetPortal);
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (data.user) {
        const { data: prof } = await client
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();
        if (prof && prof.role !== targetPortal) {
          await client.auth.signOut();
          throw new Error(
            `This account is registered as a ${prof.role}. Please sign in at the ${prof.role} portal (/${prof.role}/login).`
          );
        }
        await fetchProfile(data.user.id, targetPortal, data.user);
      }
      return;
    }

    ensureOfflineDemoWorkspace();
    const demoId = targetPortal === 'caregiver' ? DEMO_CAREGIVER_ID : DEMO_PATIENT_ID;
    const known = JSON.parse(localStorage.getItem('medicare_known_profiles_v2') || '[]') as Profile[];
    const matched = known.find((p) => p.id === demoId);

    const mockUser: any = { id: demoId, email };
    const mockProfile: Profile = matched || {
      id: demoId,
      full_name: targetPortal === 'caregiver' ? 'Rahul Sharma' : 'Ramesh Sharma',
      role: targetPortal,
      caregiver_code: targetPortal === 'caregiver' ? 'CG-482910' : undefined,
      preferred_language: 'en',
      theme: 'light',
      timezone: 'Asia/Kolkata',
      biometric_enabled: false,
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
      reminder_limit: 4,
      grace_period_minutes: 60,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    localStorage.setItem(
      getDemoKey(targetPortal),
      JSON.stringify({ user: mockUser, profile: mockProfile })
    );
    setUser(mockUser);
    setProfile(mockProfile);
    setBiometricLocked(Boolean(mockProfile.biometric_enabled));
  };

  const signOut = async () => {
    localStorage.removeItem(getDemoKey(portal));
    if (portal === 'caregiver') {
      localStorage.removeItem(SELECTED_PATIENT_KEY);
      setSelectedPatientIdState(null);
    }
    if (isSupabaseConfigured) {
      await getSupabaseClient(portal).auth.signOut().catch(() => {});
    }
    setUser(null);
    setSession(null);
    setProfile(null);
    setBiometricLocked(false);
=======
    } catch (e) {
      // Local fallback mock for demo/offline
      const mockUser: any = { id: 'demo-' + Date.now(), email };
      const mockProfile: Profile = {
        id: mockUser.id,
        full_name: fullName,
        role: role as 'patient' | 'caregiver',
        theme: 'system',
        timezone: 'Asia/Kolkata',
        biometric_enabled: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      localStorage.setItem('medicare_demo_user', JSON.stringify({ user: mockUser, profile: mockProfile }));
      setUser(mockUser);
      setProfile(mockProfile);
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (e) {
      // Local fallback mock for demo/offline
      const mockUser: any = { id: 'demo-user-1', email };
      const mockProfile: Profile = {
        id: 'demo-user-1',
        full_name: email.split('@')[0] || 'User',
        role: 'patient',
        theme: 'system',
        timezone: 'Asia/Kolkata',
        biometric_enabled: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      localStorage.setItem('medicare_demo_user', JSON.stringify({ user: mockUser, profile: mockProfile }));
      setUser(mockUser);
      setProfile(mockProfile);
    }
  };

  const signOut = async () => {
    localStorage.removeItem('medicare_demo_user');
    await supabase.auth.signOut().catch(() => {});
    setUser(null);
    setProfile(null);
>>>>>>> origin/production
  };

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) return;
<<<<<<< HEAD
    const nextUpdates = { ...updates, updated_at: new Date().toISOString() };
    if (isSupabaseConfigured) {
      const { error } = await getSupabaseClient(portal)
        .from('profiles')
        .upsert({ id: user.id, role: profile?.role || portal, ...nextUpdates }, { onConflict: 'id' });
      if (error) throw new Error(error.message);
    }
    setProfile((prev) => {
      const next = prev ? { ...prev, ...nextUpdates } : null;
      if (next) {
        cacheKnownProfile(next);
        if (!isSupabaseConfigured) {
          localStorage.setItem(getDemoKey(portal), JSON.stringify({ user, profile: next }));
        }
=======
    try {
      await supabase
        .from('profiles')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', user.id);
    } catch (e) {
      console.warn('Profile update local only', e);
    }
    setProfile(prev => {
      const next = prev ? { ...prev, ...updates } : null;
      if (next) {
        localStorage.setItem('medicare_demo_user', JSON.stringify({ user, profile: next }));
>>>>>>> origin/production
      }
      return next;
    });
  };

<<<<<<< HEAD
  const unlockWithBiometric = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!user) return { ok: false, error: 'Not signed in' };
    const res = await biometricService.verify({
      userId: user.id,
      title: 'Unlock MediCare',
      reason: 'Verify your identity to access health records',
    });
    if (res.verified) {
      setBiometricLocked(false);
      return { ok: true };
    }
    return { ok: false, error: res.error };
  };

  const unlockWithPin = async (pin: string): Promise<boolean> => {
    if (!user) return false;
    const ok = await biometricService.verifyPin(pin, user.id, profile?.pin_hash);
    if (ok) {
      setBiometricLocked(false);
    }
    return ok;
  };

  const setupPin = async (pin: string): Promise<void> => {
    if (!user) return;
    const hash = await biometricService.savePin(pin, user.id);
    await updateProfile({ pin_hash: hash });
  };

  const lockApp = () => {
    if (profile?.biometric_enabled || profile?.pin_hash) {
      setBiometricLocked(true);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        portal,
        user,
        session,
        profile,
        loading,
        biometricLocked,
        signUp,
        signIn,
        signOut,
        updateProfile,
        unlockWithBiometric,
        unlockWithPin,
        setupPin,
        lockApp,
        selectedPatientId,
        setSelectedPatientId,
      }}
    >
=======
  return (
    <AuthContext.Provider value={{ user, session, profile, loading, signUp, signIn, signOut, updateProfile }}>
>>>>>>> origin/production
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
