-- ============================================================
-- MediCare Migration 002: pg_cron Missed-Dose Automation,
-- Caregiver Invite RPC, and Supabase Realtime
-- ============================================================

-- 1. Function to mark overdue pending doses as missed
CREATE OR REPLACE FUNCTION mark_missed_doses()
RETURNS INT AS $$
DECLARE
  updated_count INT;
BEGIN
  UPDATE dose_logs
  SET status = 'missed'
  WHERE status = 'pending'
    AND scheduled_for < (now() - INTERVAL '30 minutes');

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Schedule pg_cron job every 15 minutes (when pg_cron extension is enabled)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'medicare-mark-missed-doses',
      '*/15 * * * *',
      'SELECT mark_missed_doses();'
    );
  END IF;
END $$;

-- 3. Secure one-time caregiver invite acceptance RPC
CREATE OR REPLACE FUNCTION accept_caregiver_invite(p_code TEXT)
RETURNS caregiver_links AS $$
DECLARE
  matched_link caregiver_links;
BEGIN
  UPDATE caregiver_links
  SET caregiver_id = auth.uid(),
      permission_status = 'approved'
  WHERE invite_code = p_code
    AND permission_status = 'pending'
  RETURNING * INTO matched_link;

  IF matched_link.id IS NULL THEN
    RAISE EXCEPTION 'Invalid or expired invite code';
  END IF;

  RETURN matched_link;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Enable Realtime on dose_logs for live caregiver monitoring
ALTER PUBLICATION supabase_realtime ADD TABLE dose_logs;
