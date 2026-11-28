// ============================================================
// MediCare — TypeScript Type Definitions
<<<<<<< HEAD
// Maps directly to Supabase PostgreSQL schema (001 + 002)
// ============================================================

export type UserRole = 'patient' | 'caregiver';
export type SupportedLanguage = 'en' | 'hi' | 'hinglish';
export type CaregiverPermissionLevel = 'primary' | 'secondary' | 'read_only';
export type DoseStatus = 'pending' | 'taken' | 'skipped' | 'missed';
export type TimeSlot = 'morning' | 'afternoon' | 'evening' | 'night';

=======
// Maps directly to Supabase PostgreSQL schema
// ============================================================

>>>>>>> origin/production
// --- User Profile ---
export interface Profile {
  id: string;
  full_name: string;
<<<<<<< HEAD
  role: UserRole;
  caregiver_code?: string;
  phone?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  preferred_language: SupportedLanguage;
=======
  role: 'patient' | 'caregiver';
>>>>>>> origin/production
  avatar_url?: string;
  theme: 'light' | 'dark' | 'system';
  timezone: string;
  biometric_enabled: boolean;
<<<<<<< HEAD
  quiet_hours_start: string; // HH:MM
  quiet_hours_end: string;   // HH:MM
  reminder_limit: number;
  grace_period_minutes: number;
  pin_hash?: string;
=======
>>>>>>> origin/production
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
<<<<<<< HEAD
  daily_dosage_units?: number;
=======
>>>>>>> origin/production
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
<<<<<<< HEAD
  reminder_enabled?: boolean;
=======
>>>>>>> origin/production
  is_active: boolean;
  created_at: string;
  // Joined fields
  medication?: Medication;
}

// --- Dose Log ---
export interface DoseLog {
  id: string;
  schedule_id: string;
<<<<<<< HEAD
  scheduled_for: string; // ISO or YYYY-MM-DDTHH:MM:SS
  status: DoseStatus;
  marked_at?: string;
  notes?: string;
  reminder_count?: number;
  last_reminded_at?: string;
  next_reminder_at?: string;
  snoozed_until?: string;
  action_source?: 'manual' | 'voice' | 'caregiver' | 'auto_missed';
  created_at: string;
  updated_at?: string;
=======
  scheduled_for: string; // ISO datetime
  status: 'pending' | 'taken' | 'skipped' | 'missed';
  marked_at?: string;
  notes?: string;
  created_at: string;
>>>>>>> origin/production
  // Joined fields
  schedule?: MedicationSchedule;
}

// --- Caregiver Link ---
export interface CaregiverLink {
  id: string;
  patient_id: string;
  caregiver_id: string;
  permission_status: 'pending' | 'approved' | 'rejected';
<<<<<<< HEAD
  permission_level: CaregiverPermissionLevel;
  initiated_by: UserRole;
  invite_code?: string;
  created_at: string;
  updated_at?: string;
=======
  invite_code?: string;
  created_at: string;
>>>>>>> origin/production
  // Joined
  patient?: Profile;
  caregiver?: Profile;
}

<<<<<<< HEAD
// --- Refill History ---
export interface RefillHistoryEntry {
  id: string;
  medication_id: string;
  patient_id: string;
  recorded_by: string;
  previous_stock: number;
  added_stock: number;
  new_stock: number;
  notes?: string;
  created_at: string;
  medication?: Medication;
}

// --- Medicine Addition Request ---
export interface MedicineRequest {
  id: string;
  patient_id: string;
  medicine_name: string;
  dosage?: string;
  form: Medication['form'];
  timing_preference?: string;
  notes?: string;
  requested_via: 'button' | 'voice';
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by?: string;
  review_notes?: string;
  created_medication_id?: string;
  created_at: string;
  reviewed_at?: string;
  patient?: Profile;
}

// --- Notification / Alert ---
export type AppNotificationType =
  | 'medicine_due'
  | 'medicine_reminder'
  | 'dose_taken'
  | 'dose_skipped'
  | 'dose_missed'
  | 'unconfirmed_dose'
  | 'low_stock'
  | 'refill_required'
  | 'medicine_request'
  | 'connection_request'
  | 'connection_approved'
  | 'system';

export interface AppNotification {
  id: string;
  recipient_id: string;
  patient_id: string;
  actor_id?: string;
  type: AppNotificationType;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  is_read: boolean;
  acknowledged_at?: string;
  acknowledged_by?: string;
  dedupe_key?: string;
  created_at: string;
  patient?: Profile;
}

// --- Voice Interaction History ---
export interface VoiceInteractionEntry {
  id: string;
  user_id: string;
  patient_id?: string;
  role: UserRole;
  language: SupportedLanguage;
  transcript: string;
  intent?: string;
  response: string;
  tool_used?: string;
  action_taken: boolean;
  created_at: string;
}

=======
>>>>>>> origin/production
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
<<<<<<< HEAD
  language?: SupportedLanguage;
  toolUsed?: string;
  proposal?: AIActionProposal;
  pendingConfirmation?: {
    action: string;
    summary: string;
    payload: Record<string, unknown>;
  };
  timestamp: string;
}

// --- Analytics Types ---
export interface AdherenceData {
  date: string;
  fullDate?: string;
  taken: number;
  missed: number;
  skipped: number;
  pending: number;
  total: number;
  percent: number;
  missedPercent: number;
}

export interface MedicineAdherenceSummary {
  medicationId: string;
  medicineName: string;
  dosage: string;
  taken: number;
  missed: number;
  skipped: number;
  total: number;
  adherencePercent: number;
}

export interface PatientComparisonSummary {
  patientId: string;
  patientName: string;
  adherencePercent: number;
  missedPercent: number;
  takenCount: number;
  missedCount: number;
  skippedCount: number;
  totalScheduled: number;
  lowStockCount: number;
}

export interface RefillForecast {
  medication: Medication;
  dailyConsumption: number;
  daysRemaining: number | null;
  expectedRefillDate: string | null;
  isLowStock: boolean;
=======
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
>>>>>>> origin/production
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
