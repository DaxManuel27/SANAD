-- ============================================================
-- SANAD Phase 10 Migration — Design parity (1:1 with design docs)
-- Run in Supabase SQL Editor AFTER phase9-migration.sql
--
-- Covers:
--   1. Remove the appointment-booking system (not in either design doc)
--   2. A1 — Call-centre / agent intake channel (agent role + intake_channel)
--   3. A2 — Government TTT (Treatment Travel Abroad) funding route
-- Idempotent: safe to re-run.
-- ============================================================

-- ── 1. Remove appointment-booking system ────────────────────
-- SANAD is concierge-driven (case manager schedules calls); patient
-- self-booking appears in neither design document.

DROP POLICY IF EXISTS "Users can view their own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Users can insert their own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Users can update their own appointments" ON public.appointments;

DROP TRIGGER IF EXISTS update_appointments_updated_at ON public.appointments;

DROP INDEX IF EXISTS idx_appointments_user_id;
DROP INDEX IF EXISTS idx_appointments_date;

-- Drop the activity_log FK column that references appointments.
ALTER TABLE public.activity_log DROP COLUMN IF EXISTS related_appointment_id;

DROP TABLE IF EXISTS public.appointments;

-- ── 2. A1 — Call-centre / agent intake channel ──────────────
-- Adds the 'agent' role (call-centre staff who log cases on behalf of
-- patients who phone the toll-free number) and records the intake channel.

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('patient', 'caregiver', 'charity', 'admin', 'case_manager', 'nurse', 'insurance_company', 'agent'));

ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS intake_channel varchar
    CHECK (intake_channel IN ('platform', 'email', 'call_centre'))
    DEFAULT 'platform';

-- Allow 'call_centre' as a referral_source (parallel to the 'email' channel).
ALTER TABLE public.cases DROP CONSTRAINT IF EXISTS cases_referral_source_check;
ALTER TABLE public.cases ADD CONSTRAINT cases_referral_source_check
  CHECK (referral_source IN ('patient', 'charity', 'hco', 'insurance', 'email', 'call_centre'));

-- Allow agents to create/manage cases on behalf of patients.
DROP POLICY IF EXISTS "Agents can insert cases" ON public.cases;
CREATE POLICY "Agents can insert cases" ON public.cases
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin', 'agent'))
  );

DROP POLICY IF EXISTS "Agents can view cases" ON public.cases;
CREATE POLICY "Agents can view cases" ON public.cases
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin', 'agent'))
  );

-- ── 3. A2 — Government TTT (Treatment Travel Abroad) ────────
-- Records that a case is being routed for treatment abroad and tracks
-- its funding/approval state. Government funding is captured via the
-- existing charity_support.sponsor_type = 'government' value.

ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS is_travel_abroad boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS treatment_country varchar,
  ADD COLUMN IF NOT EXISTS ttt_status varchar
    CHECK (ttt_status IN ('none', 'proposed', 'approved', 'in_progress', 'completed'))
    DEFAULT 'none';

-- Government / corporate sponsors are not charity profiles, so charity_id
-- must be nullable when sponsor_type is 'government' or 'corporate_sponsor'.
ALTER TABLE public.charity_support ALTER COLUMN charity_id DROP NOT NULL;
