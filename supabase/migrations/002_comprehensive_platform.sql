-- ============================================================
-- MediCare Platform Migration 002
-- Multi-Patient / Multi-Caregiver, Requests, Refills,
-- Notifications, 30-Min Reminders, Voice History & RLS
-- ============================================================

-- 1. Extend profiles with Caregiver ID, Preferences & Safety Settings
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS caregiver_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS emergency_contact_name TEXT,
  ADD COLUMN IF NOT EXISTS emergency_contact_phone TEXT,
  ADD COLUMN IF NOT EXISTS preferred_language TEXT NOT NULL DEFAULT 'en'
    CHECK (preferred_language IN ('en', 'hi', 'hinglish')),
  ADD COLUMN IF NOT EXISTS quiet_hours_start TIME NOT NULL DEFAULT '22:00',
  ADD COLUMN IF NOT EXISTS quiet_hours_end TIME NOT NULL DEFAULT '07:00',
  ADD COLUMN IF NOT EXISTS reminder_limit INT NOT NULL DEFAULT 4 CHECK (reminder_limit BETWEEN 1 AND 12),
  ADD COLUMN IF NOT EXISTS grace_period_minutes INT NOT NULL DEFAULT 60 CHECK (grace_period_minutes BETWEEN 15 AND 240),
  ADD COLUMN IF NOT EXISTS pin_hash TEXT;

-- Helper function to generate unique Caregiver IDs like CG-482910
CREATE OR REPLACE FUNCTION generate_caregiver_code()
RETURNS TEXT AS $$
DECLARE
  new_code TEXT;
  exists_flag BOOLEAN;
BEGIN
  LOOP
    new_code := 'CG-' || LPAD(FLOOR(RANDOM() * 900000 + 100000)::TEXT, 6, '0');
    SELECT EXISTS(SELECT 1 FROM profiles WHERE caregiver_code = new_code) INTO exists_flag;
    EXIT WHEN NOT exists_flag;
  END LOOP;
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- Backfill caregiver_code for existing caregivers
UPDATE profiles
SET caregiver_code = generate_caregiver_code()
WHERE role = 'caregiver' AND caregiver_code IS NULL;

-- Fix handle_new_user trigger to preserve role & generate caregiver_code
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  user_role TEXT;
  cg_code TEXT;
BEGIN
  user_role := COALESCE(NEW.raw_user_meta_data->>'role', 'patient');
  IF user_role NOT IN ('patient', 'caregiver') THEN
    user_role := 'patient';
  END IF;

  IF user_role = 'caregiver' THEN
    cg_code := generate_caregiver_code();
  ELSE
    cg_code := NULL;
  END IF;

  INSERT INTO profiles (id, full_name, role, caregiver_code)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    user_role,
    cg_code
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), profiles.full_name),
    role = EXCLUDED.role,
    caregiver_code = COALESCE(profiles.caregiver_code, EXCLUDED.caregiver_code);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Allow authenticated users to look up basic caregiver/patient info by ID or caregiver_code for pairing
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Authenticated users can view connected or lookup profiles" ON profiles;
CREATE POLICY "Authenticated users can view connected or lookup profiles" ON profiles
  FOR SELECT USING (auth.role() = 'authenticated');

-- 2. Extend caregiver_links for Permissions & Mutual Requests
ALTER TABLE caregiver_links
  ADD COLUMN IF NOT EXISTS permission_level TEXT NOT NULL DEFAULT 'primary'
    CHECK (permission_level IN ('primary', 'secondary', 'read_only')),
  ADD COLUMN IF NOT EXISTS initiated_by TEXT NOT NULL DEFAULT 'patient'
    CHECK (initiated_by IN ('patient', 'caregiver')),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Helper function for RLS without recursion
CREATE OR REPLACE FUNCTION is_approved_caregiver(p_patient_id UUID, p_require_write BOOLEAN DEFAULT false)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM caregiver_links
    WHERE patient_id = p_patient_id
      AND caregiver_id = auth.uid()
      AND permission_status = 'approved'
      AND (
        NOT p_require_write
        OR permission_level IN ('primary', 'secondary')
      )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION is_primary_caregiver(p_patient_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM caregiver_links
    WHERE patient_id = p_patient_id
      AND caregiver_id = auth.uid()
      AND permission_status = 'approved'
      AND permission_level = 'primary'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

DROP POLICY IF EXISTS "Patients can manage their links" ON caregiver_links;
CREATE POLICY "Patients and primary caregivers can manage links" ON caregiver_links
  FOR ALL USING (
    auth.uid() = patient_id
    OR is_primary_caregiver(patient_id)
  );

CREATE POLICY "Caregivers can request connections" ON caregiver_links
  FOR INSERT WITH CHECK (
    auth.uid() = caregiver_id
    AND permission_status = 'pending'
    AND initiated_by = 'caregiver'
  );

CREATE POLICY "Caregivers can remove own links" ON caregiver_links
  FOR DELETE USING (auth.uid() = caregiver_id);

-- 3. Extend medications & RLS for caregiver management
ALTER TABLE medications
  ADD COLUMN IF NOT EXISTS daily_dosage_units NUMERIC(6,2) NOT NULL DEFAULT 1;

DROP POLICY IF EXISTS "Caregivers can view patient medications" ON medications;
CREATE POLICY "Caregivers can view patient medications" ON medications
  FOR SELECT USING (is_approved_caregiver(user_id, false));

CREATE POLICY "Authorized caregivers can manage patient medications" ON medications
  FOR ALL USING (is_approved_caregiver(user_id, true));

-- 4. Extend medication_schedules & RLS
ALTER TABLE medication_schedules
  ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN NOT NULL DEFAULT true;

CREATE POLICY "Caregivers can view patient schedules" ON medication_schedules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM medications m
      WHERE m.id = medication_schedules.medication_id
        AND is_approved_caregiver(m.user_id, false)
    )
  );

CREATE POLICY "Authorized caregivers can manage patient schedules" ON medication_schedules
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM medications m
      WHERE m.id = medication_schedules.medication_id
        AND is_approved_caregiver(m.user_id, true)
    )
  );

-- 5. Extend dose_logs with 30-min reminder tracking & unique dose constraint
ALTER TABLE dose_logs
  ADD COLUMN IF NOT EXISTS reminder_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_reminded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS next_reminder_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS snoozed_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS action_source TEXT NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_dose_logs_schedule_for'
  ) THEN
    ALTER TABLE dose_logs ADD CONSTRAINT uq_dose_logs_schedule_for UNIQUE (schedule_id, scheduled_for);
  END IF;
END $$;

CREATE POLICY "Caregivers can view patient dose logs" ON dose_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM medication_schedules ms
      JOIN medications m ON m.id = ms.medication_id
      WHERE ms.id = dose_logs.schedule_id
        AND is_approved_caregiver(m.user_id, false)
    )
  );

CREATE POLICY "Authorized caregivers can update patient dose logs" ON dose_logs
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM medication_schedules ms
      JOIN medications m ON m.id = ms.medication_id
      WHERE ms.id = dose_logs.schedule_id
        AND is_approved_caregiver(m.user_id, true)
    )
  );

-- 6. REFILL HISTORY
CREATE TABLE IF NOT EXISTS refill_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  medication_id UUID NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  recorded_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  previous_stock INT NOT NULL,
  added_stock INT NOT NULL CHECK (added_stock >= 0),
  new_stock INT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE refill_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Patients and caregivers can view refill history" ON refill_history
  FOR SELECT USING (
    auth.uid() = patient_id OR is_approved_caregiver(patient_id, false)
  );
CREATE POLICY "Authorized caregivers can insert refill history" ON refill_history
  FOR INSERT WITH CHECK (
    auth.uid() = recorded_by AND (auth.uid() = patient_id OR is_approved_caregiver(patient_id, true))
  );

-- 7. MEDICINE REQUESTS (Patient requests -> Caregiver approves)
CREATE TABLE IF NOT EXISTS medicine_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  medicine_name TEXT NOT NULL,
  dosage TEXT,
  form TEXT NOT NULL DEFAULT 'tablet' CHECK (form IN ('tablet','capsule','syrup','injection','drops','inhaler','other')),
  timing_preference TEXT,
  notes TEXT,
  requested_via TEXT NOT NULL DEFAULT 'button' CHECK (requested_via IN ('button', 'voice')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES profiles(id),
  review_notes TEXT,
  created_medication_id UUID REFERENCES medications(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

ALTER TABLE medicine_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Patients can create and view own requests" ON medicine_requests
  FOR SELECT USING (auth.uid() = patient_id OR is_approved_caregiver(patient_id, false));
CREATE POLICY "Patients can insert own medicine requests" ON medicine_requests
  FOR INSERT WITH CHECK (auth.uid() = patient_id);
CREATE POLICY "Authorized caregivers can review medicine requests" ON medicine_requests
  FOR UPDATE USING (is_approved_caregiver(patient_id, true));

-- 8. NOTIFICATIONS (Patient & Caregiver persistent alerts)
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN (
    'medicine_due', 'medicine_reminder', 'dose_taken', 'dose_skipped',
    'dose_missed', 'unconfirmed_dose', 'low_stock', 'refill_required',
    'medicine_request', 'connection_request', 'connection_approved', 'system'
  )),
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}',
  is_read BOOLEAN NOT NULL DEFAULT false,
  acknowledged_at TIMESTAMPTZ,
  acknowledged_by UUID REFERENCES profiles(id),
  dedupe_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Recipients can view and update own notifications" ON notifications
  FOR SELECT USING (auth.uid() = recipient_id);
CREATE POLICY "Recipients can mark own notifications read or acknowledged" ON notifications
  FOR UPDATE USING (auth.uid() = recipient_id);
CREATE POLICY "Authenticated users can create notifications for authorized links" ON notifications
  FOR INSERT WITH CHECK (
    auth.uid() = recipient_id
    OR auth.uid() = patient_id
    OR is_approved_caregiver(patient_id, false)
    OR EXISTS (
      SELECT 1 FROM caregiver_links cl
      WHERE cl.patient_id = notifications.patient_id
        AND cl.caregiver_id = notifications.recipient_id
    )
    OR EXISTS (
      SELECT 1 FROM caregiver_links cl
      WHERE cl.patient_id = notifications.recipient_id
        AND cl.caregiver_id = auth.uid()
    )
  );

-- 9. VOICE INTERACTION HISTORY
CREATE TABLE IF NOT EXISTS voice_interaction_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('patient', 'caregiver')),
  language TEXT NOT NULL DEFAULT 'en',
  transcript TEXT NOT NULL,
  intent TEXT,
  response TEXT NOT NULL,
  tool_used TEXT,
  action_taken BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE voice_interaction_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own voice history" ON voice_interaction_history
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Caregivers can view patient voice history" ON voice_interaction_history
  FOR SELECT USING (patient_id IS NOT NULL AND is_approved_caregiver(patient_id, false));

-- 10. INDEXES
CREATE INDEX IF NOT EXISTS idx_profiles_caregiver_code ON profiles(caregiver_code);
CREATE INDEX IF NOT EXISTS idx_refill_history_med ON refill_history(medication_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_refill_history_patient ON refill_history(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_medicine_requests_patient ON medicine_requests(patient_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_patient ON notifications(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_voice_history_user ON voice_interaction_history(user_id, created_at DESC);
