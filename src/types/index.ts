// ============================================================
// MediCare — TypeScript Type Definitions
// Maps directly to Supabase PostgreSQL schema
// ============================================================

// --- User Profile ---
export interface Profile {
  id: string;
  full_name: string;
  role: 'patient' | 'caregiver';
  avatar_url?: string;
  theme: 'light' | 'dark' | 'system';
  timezone: string;
  biometric_enabled: boolean;
  created_at: string;
  updated_at: string;
}

// --- Medication ---
export interface Medication {
  id: string;
  user_id: string;
  medicine_name: string;
  generic_name?: string;
  prescribed_dosage: string;
  form: 'tablet' | 'capsule' | 'syrup' | 'injection' | 'drops' | 'inhaler' | 'other';
  quantity_remaining: number;
  refill_threshold: number;
  instructions?: string;
  prescribed_by?: string;
  color?: string;
  image_url?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// --- Medication Schedule ---
export interface MedicationSchedule {
  id: string;
  medication_id: string;
  scheduled_time: string; // HH:MM format
  frequency: 'daily' | 'weekly' | 'monthly' | 'as_needed';
  days_of_week?: number[]; // 0=Sun, 1=Mon, etc.
  start_date: string;
  end_date?: string;
  meal_relation?: 'before_meal' | 'after_meal' | 'with_meal' | 'empty_stomach' | 'any';
  is_active: boolean;
  created_at: string;
  // Joined fields
  medication?: Medication;
}

// --- Dose Log ---
export interface DoseLog {
  id: string;
  schedule_id: string;
  scheduled_for: string; // ISO datetime
  status: 'pending' | 'taken' | 'skipped' | 'missed';
  marked_at?: string;
  notes?: string;
  created_at: string;
  // Joined fields
  schedule?: MedicationSchedule;
}

// --- Caregiver Link ---
export interface CaregiverLink {
  id: string;
  patient_id: string;
  caregiver_id: string;
  permission_status: 'pending' | 'approved' | 'rejected';
  invite_code?: string;
  created_at: string;
  // Joined
  patient?: Profile;
  caregiver?: Profile;
}

// --- AI Action Proposal ---
export interface AIActionProposal {
  id: string;
  user_id: string;
  action_type: 'create_schedule' | 'modify_schedule' | 'set_reminder' | 'flag_concern';
  proposed_action: Record<string, unknown>;
  explanation: string;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  created_at: string;
}

// --- Device Token ---
export interface DeviceToken {
  id: string;
  user_id: string;
  platform: 'android' | 'web';
  fcm_token: string;
  created_at: string;
}

// --- AI Chat Types ---
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  proposal?: AIActionProposal;
  timestamp: string;
}

// --- Dashboard Stats ---
export interface DashboardStats {
  totalMedications: number;
  todayDoses: number;
  dosesTaken: number;
  dosesMissed: number;
  dosesPending: number;
  adherencePercent: number;
  lowStockMeds: Medication[];
  nextDose?: {
    medication: Medication;
    schedule: MedicationSchedule;
    scheduledFor: string;
  };
}

// --- Adherence Data ---
export interface AdherenceData {
  date: string;
  taken: number;
  missed: number;
  skipped: number;
  total: number;
  percent: number;
}

// --- Safety Concern ---
export interface SafetyConcern {
  id: string;
  severity: 'low' | 'medium' | 'high';
  medications: string[];
  description: string;
  recommendation: string;
}

// --- Sync Queue Item ---
export interface SyncQueueItem {
  id: string;
  table_name: string;
  operation: 'insert' | 'update' | 'delete';
  record_id: string;
  data: Record<string, unknown>;
  created_at: string;
  synced: boolean;
}
