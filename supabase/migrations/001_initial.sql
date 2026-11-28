-- ============================================================
-- MediCare Database Schema
-- PostgreSQL + Supabase Row Level Security
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================
-- 1. PROFILES
-- =====================
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'patient' CHECK (role IN ('patient', 'caregiver')),
  avatar_url TEXT,
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  biometric_enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- =====================
-- 2. MEDICATIONS
-- =====================
CREATE TABLE medications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  medicine_name TEXT NOT NULL,
  generic_name TEXT,
  prescribed_dosage TEXT NOT NULL,
  form TEXT NOT NULL DEFAULT 'tablet' CHECK (form IN ('tablet','capsule','syrup','injection','drops','inhaler','other')),
  quantity_remaining INT NOT NULL DEFAULT 0,
  refill_threshold INT NOT NULL DEFAULT 5,
  instructions TEXT,
  prescribed_by TEXT,
  color TEXT,
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE medications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own medications" ON medications FOR ALL USING (auth.uid() = user_id);
<<<<<<< HEAD
=======
CREATE POLICY "Caregivers can view patient medications" ON medications FOR SELECT USING (
  EXISTS (SELECT 1 FROM caregiver_links WHERE caregiver_id = auth.uid() AND patient_id = medications.user_id AND permission_status = 'approved')
);
>>>>>>> origin/production

-- =====================
-- 3. MEDICATION SCHEDULES
-- =====================
CREATE TABLE medication_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medication_id UUID NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
  scheduled_time TIME NOT NULL,
  frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily','weekly','monthly','as_needed')),
  days_of_week INT[],
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  meal_relation TEXT DEFAULT 'any' CHECK (meal_relation IN ('before_meal','after_meal','with_meal','empty_stomach','any')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE medication_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own schedules" ON medication_schedules FOR ALL USING (
  EXISTS (SELECT 1 FROM medications WHERE medications.id = medication_schedules.medication_id AND medications.user_id = auth.uid())
);

-- =====================
-- 4. DOSE LOGS
-- =====================
CREATE TABLE dose_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  schedule_id UUID NOT NULL REFERENCES medication_schedules(id) ON DELETE CASCADE,
  scheduled_for TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','taken','skipped','missed')),
  marked_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE dose_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own dose logs" ON dose_logs FOR ALL USING (
  EXISTS (SELECT 1 FROM medication_schedules ms JOIN medications m ON m.id = ms.medication_id WHERE ms.id = dose_logs.schedule_id AND m.user_id = auth.uid())
);

-- =====================
-- 5. CAREGIVER LINKS
-- =====================
CREATE TABLE caregiver_links (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  caregiver_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  permission_status TEXT NOT NULL DEFAULT 'pending' CHECK (permission_status IN ('pending','approved','rejected')),
  invite_code TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(patient_id, caregiver_id)
);

ALTER TABLE caregiver_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their links" ON caregiver_links FOR SELECT USING (auth.uid() = patient_id OR auth.uid() = caregiver_id);
CREATE POLICY "Patients can manage their links" ON caregiver_links FOR ALL USING (auth.uid() = patient_id);
<<<<<<< HEAD
CREATE POLICY "Caregivers can view patient medications" ON medications FOR SELECT USING (
  EXISTS (SELECT 1 FROM caregiver_links WHERE caregiver_id = auth.uid() AND patient_id = medications.user_id AND permission_status = 'approved')
);
=======
>>>>>>> origin/production

-- =====================
-- 6. AI ACTION PROPOSALS
-- =====================
CREATE TABLE ai_action_proposals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (action_type IN ('create_schedule','modify_schedule','set_reminder','flag_concern')),
  proposed_action JSONB NOT NULL DEFAULT '{}',
  explanation TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','executed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE ai_action_proposals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own proposals" ON ai_action_proposals FOR ALL USING (auth.uid() = user_id);

-- =====================
-- 7. DEVICE TOKENS
-- =====================
CREATE TABLE device_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('android','web')),
  fcm_token TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, fcm_token)
);

ALTER TABLE device_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own tokens" ON device_tokens FOR ALL USING (auth.uid() = user_id);

-- =====================
-- INDEXES
-- =====================
CREATE INDEX idx_medications_user ON medications(user_id);
CREATE INDEX idx_schedules_medication ON medication_schedules(medication_id);
CREATE INDEX idx_dose_logs_schedule ON dose_logs(schedule_id);
CREATE INDEX idx_dose_logs_scheduled_for ON dose_logs(scheduled_for);
CREATE INDEX idx_caregiver_links_patient ON caregiver_links(patient_id);
CREATE INDEX idx_caregiver_links_caregiver ON caregiver_links(caregiver_id);
CREATE INDEX idx_ai_proposals_user ON ai_action_proposals(user_id);
