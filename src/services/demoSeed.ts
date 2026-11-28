import { isSupabaseConfigured } from '@/services/supabase';
import { cacheKnownProfile } from '@/features/caregiver/caregiverService';
import { deterministicUuid, getLocalDateString } from '@/utils/id';
import type { Profile, Medication, MedicationSchedule, CaregiverLink, DoseLog } from '@/types';

const DEMO_SEED_FLAG = 'medicare_demo_seeded_v2';

export const DEMO_PATIENT_ID = '11111111-1111-4111-a111-111111111111';
export const DEMO_CAREGIVER_ID = '22222222-2222-4222-a222-222222222222';
export const DEMO_CAREGIVER_2_ID = '33333333-3333-4333-a333-333333333333';

export function ensureOfflineDemoWorkspace(): void {
  if (isSupabaseConfigured) return;
  if (localStorage.getItem(DEMO_SEED_FLAG)) return;

  const now = new Date().toISOString();
  const today = getLocalDateString();

  const patientProfile: Profile = {
    id: DEMO_PATIENT_ID,
    full_name: 'Ramesh Sharma',
    role: 'patient',
    phone: '+91 98765 43210',
    emergency_contact_name: 'Rahul Sharma (Son)',
    emergency_contact_phone: '+91 98111 22334',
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

  const caregiverProfile: Profile = {
    id: DEMO_CAREGIVER_ID,
    full_name: 'Rahul Sharma',
    role: 'caregiver',
    caregiver_code: 'CG-482910',
    phone: '+91 98111 22334',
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

  const caregiver2Profile: Profile = {
    id: DEMO_CAREGIVER_2_ID,
    full_name: 'Dr. Priya Verma',
    role: 'caregiver',
    caregiver_code: 'CG-774120',
    phone: '+91 98222 55667',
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

  cacheKnownProfile(patientProfile);
  cacheKnownProfile(caregiverProfile);
  cacheKnownProfile(caregiver2Profile);

  const links: CaregiverLink[] = [
    {
      id: deterministicUuid('demo-link-1'),
      patient_id: DEMO_PATIENT_ID,
      caregiver_id: DEMO_CAREGIVER_ID,
      permission_status: 'approved',
      permission_level: 'primary',
      initiated_by: 'patient',
      created_at: now,
      patient: patientProfile,
      caregiver: caregiverProfile,
    },
    {
      id: deterministicUuid('demo-link-2'),
      patient_id: DEMO_PATIENT_ID,
      caregiver_id: DEMO_CAREGIVER_2_ID,
      permission_status: 'approved',
      permission_level: 'secondary',
      initiated_by: 'patient',
      created_at: now,
      patient: patientProfile,
      caregiver: caregiver2Profile,
    },
  ];
  localStorage.setItem('medicare_caregiver_links_v2', JSON.stringify(links));

  const meds: Medication[] = [
    {
      id: deterministicUuid('demo-med-1'),
      user_id: DEMO_PATIENT_ID,
      medicine_name: 'Metformin',
      generic_name: 'Metformin Hydrochloride',
      prescribed_dosage: '500mg',
      form: 'tablet',
      quantity_remaining: 26,
      refill_threshold: 7,
      daily_dosage_units: 1,
      instructions: 'Take after breakfast with water',
      prescribed_by: 'Dr. Anita Mehta',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: deterministicUuid('demo-med-2'),
      user_id: DEMO_PATIENT_ID,
      medicine_name: 'Amlodipine',
      generic_name: 'Amlodipine Besylate',
      prescribed_dosage: '5mg',
      form: 'tablet',
      quantity_remaining: 18,
      refill_threshold: 5,
      daily_dosage_units: 1,
      instructions: 'Take in the morning for blood pressure',
      prescribed_by: 'Dr. R. K. Sharma',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: deterministicUuid('demo-med-3'),
      user_id: DEMO_PATIENT_ID,
      medicine_name: 'Atorvastatin',
      generic_name: 'Atorvastatin Calcium',
      prescribed_dosage: '20mg',
      form: 'tablet',
      quantity_remaining: 4,
      refill_threshold: 5,
      daily_dosage_units: 1,
      instructions: 'Take at night before sleeping',
      prescribed_by: 'Dr. R. K. Sharma',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
  ];
  localStorage.setItem('medicare_medications', JSON.stringify(meds));

  const schedules: MedicationSchedule[] = [
    {
      id: deterministicUuid('demo-sched-1'),
      medication_id: meds[0].id,
      scheduled_time: '08:30',
      frequency: 'daily',
      start_date: today,
      meal_relation: 'after_meal',
      reminder_enabled: true,
      is_active: true,
      created_at: now,
      medication: meds[0],
    },
    {
      id: deterministicUuid('demo-sched-2'),
      medication_id: meds[1].id,
      scheduled_time: '13:30',
      frequency: 'daily',
      start_date: today,
      meal_relation: 'after_meal',
      reminder_enabled: true,
      is_active: true,
      created_at: now,
      medication: meds[1],
    },
    {
      id: deterministicUuid('demo-sched-3'),
      medication_id: meds[2].id,
      scheduled_time: '21:30',
      frequency: 'daily',
      start_date: today,
      meal_relation: 'any',
      reminder_enabled: true,
      is_active: true,
      created_at: now,
      medication: meds[2],
    },
  ];
  localStorage.setItem('medicare_schedules', JSON.stringify(schedules));

  // Seed 5 days of real historical dose logs so analytics are backed by actual records
  const logs: DoseLog[] = [];
  for (let d = 5; d >= 1; d--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - d);
    const dStr = getLocalDateString(dt);
    schedules.forEach((s, idx) => {
      const status: DoseLog['status'] =
        d === 3 && idx === 2 ? 'missed' : d === 2 && idx === 1 ? 'skipped' : 'taken';
      logs.push({
        id: deterministicUuid(`dose:${s.id}:${dStr}`),
        schedule_id: s.id,
        scheduled_for: `${dStr}T${s.scheduled_time}:00`,
        status,
        marked_at: status !== 'missed' ? `${dStr}T${s.scheduled_time}:12` : undefined,
        created_at: now,
        schedule: s,
      });
    });
  }
  localStorage.setItem('medicare_dose_logs', JSON.stringify(logs));
  localStorage.setItem(DEMO_SEED_FLAG, '1');
}
