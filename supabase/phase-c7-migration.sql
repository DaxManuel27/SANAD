-- ============================================================
-- SANAD Phase C.7 Migration
-- External committee reviewer workflow
-- Run in Supabase SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS external_reviewers (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  case_id uuid NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  reviewer_profile_id uuid REFERENCES auth.users(id),
  reviewer_name varchar,
  specialization varchar,
  notes text,
  reviewed_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_external_reviewers_case ON external_reviewers(case_id);

ALTER TABLE external_reviewers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage external reviewers"
  ON external_reviewers FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );
