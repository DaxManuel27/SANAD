-- ============================================================
-- SANAD Remaining Phases Migration
-- Covers: Phase C, D, E DB changes
-- Run in Supabase SQL Editor
-- ============================================================

-- ── Phase C.1 ─────────────────────────────────────────────
-- Abnormal lab result escalation
ALTER TABLE lab_schedules
  ADD COLUMN IF NOT EXISTS is_abnormal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS abnormal_notes text,
  ADD COLUMN IF NOT EXISTS escalation_triggered_at timestamptz;

-- ── Phase C.2 ─────────────────────────────────────────────
-- ICD-11 disease categorization + case type
ALTER TABLE cases
  ADD COLUMN IF NOT EXISTS icd_category varchar,
  ADD COLUMN IF NOT EXISTS icd_code varchar,
  ADD COLUMN IF NOT EXISTS case_category varchar CHECK (case_category IN ('cold','er')) DEFAULT 'cold';

-- ── Phase C.4 ─────────────────────────────────────────────
-- SLA target hours
ALTER TABLE case_sla_events
  ADD COLUMN IF NOT EXISTS target_hours int;

-- ── Phase C.5 ─────────────────────────────────────────────
-- BUPA repeat prescription cycle
ALTER TABLE prescriptions
  ADD COLUMN IF NOT EXISTS repeat_interval_days int DEFAULT 60,
  ADD COLUMN IF NOT EXISTS next_due_date date;

-- ── Phase C.6 ─────────────────────────────────────────────
-- Home medication delivery tracking
CREATE TABLE IF NOT EXISTS prescription_deliveries (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  prescription_id uuid NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  status varchar NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','dispatched','delivered','failed')),
  delivery_date date,
  notes text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_prescription_deliveries_prescription ON prescription_deliveries(prescription_id);

-- ── Phase D.1 ─────────────────────────────────────────────
-- Charity case selection preferences
CREATE TABLE IF NOT EXISTS charity_preferences (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  charity_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  disease_areas text[] DEFAULT '{}',
  emirates text[] DEFAULT '{}',
  max_support_amount_aed numeric(12,2),
  support_types text[] DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ── Phase D.3 ─────────────────────────────────────────────
-- Insurer case decision workflow
ALTER TABLE cases
  ADD COLUMN IF NOT EXISTS insurer_decision varchar CHECK (insurer_decision IN ('pending','approved','rejected')) DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS insurer_decision_notes text,
  ADD COLUMN IF NOT EXISTS insurer_decided_at timestamptz;

-- ── Phase D.5 ─────────────────────────────────────────────
-- Provider specialty matching
ALTER TABLE providers
  ADD COLUMN IF NOT EXISTS specialties text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_international boolean NOT NULL DEFAULT false;

-- ── Phase D.7 ─────────────────────────────────────────────
-- Sponsor support type
ALTER TABLE charity_support
  ADD COLUMN IF NOT EXISTS sponsor_name varchar,
  ADD COLUMN IF NOT EXISTS sponsor_type varchar CHECK (sponsor_type IN ('charity','corporate_sponsor','government')) DEFAULT 'charity';

-- ── Phase E.1 ─────────────────────────────────────────────
-- Patient satisfaction feedback
CREATE TABLE IF NOT EXISTS case_feedback (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  case_id uuid NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  caregiver_rating int CHECK (caregiver_rating BETWEEN 1 AND 5),
  care_quality_rating int CHECK (care_quality_rating BETWEEN 1 AND 5),
  comments text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(case_id, patient_id)
);

CREATE INDEX IF NOT EXISTS idx_case_feedback_case ON case_feedback(case_id);
