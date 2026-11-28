<<<<<<< HEAD
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { UserRole } from '@/types';

const env = (import.meta as any).env || {};
const supabaseUrl = env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || 'placeholder-key';

export const isSupabaseConfigured = Boolean(
  env.VITE_SUPABASE_URL &&
    env.VITE_SUPABASE_ANON_KEY &&
    !supabaseUrl.includes('placeholder.supabase.co')
);

export function getActivePortalFromLocation(): UserRole {
  if (typeof window !== 'undefined' && window.location?.pathname) {
    if (window.location.pathname.startsWith('/caregiver')) return 'caregiver';
    if (window.location.pathname.startsWith('/patient')) return 'patient';
  }
  return 'patient';
}

export const patientSupabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storageKey: 'medicare_sb_patient_auth',
=======
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-key';

export const isSupabaseConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_ANON_KEY &&
  !supabaseUrl.includes('placeholder.supabase.co')
);

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
>>>>>>> origin/production
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

<<<<<<< HEAD
export const caregiverSupabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storageKey: 'medicare_sb_caregiver_auth',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

export function getSupabaseClient(portal?: UserRole): SupabaseClient {
  const active = portal || getActivePortalFromLocation();
  return active === 'caregiver' ? caregiverSupabase : patientSupabase;
}

export const supabase: SupabaseClient = new Proxy(patientSupabase, {
  get(_target, prop) {
    const client = getSupabaseClient();
    const value = (client as any)[prop];
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

=======
>>>>>>> origin/production
export default supabase;
