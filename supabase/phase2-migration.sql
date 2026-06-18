-- ============================================
-- SANAD Phase 2 Migration
-- Run this in Supabase SQL Editor AFTER phase1-migration.sql
-- ============================================

-- ============================================
-- Phase 2.1 — Case Manager and Nurse Roles
-- ============================================

-- 1. Add nurse + CM assignment columns to cases
ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS assigned_nurse_id UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS assigned_case_manager_id UUID REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS nurse_assigned_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS cm_assigned_at TIMESTAMP WITH TIME ZONE;

-- 2. Expand case_reviews.review_type to include nurse/CM assignments
ALTER TABLE public.case_reviews
  DROP CONSTRAINT IF EXISTS case_reviews_review_type_check;

ALTER TABLE public.case_reviews
  ADD CONSTRAINT case_reviews_review_type_check
  CHECK (review_type IN ('internal', 'external', 'test_request', 'assignment', 'nurse_assignment', 'cm_assignment'));

-- 3. SLA events table — tracks workflow milestones per case
CREATE TABLE IF NOT EXISTS public.case_sla_events (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL,
  event_type TEXT CHECK (event_type IN (
    'nurse_contacted',
    'cm_responded',
    'recommendation_sent',
    'note'
  )) NOT NULL,
  actor_id UUID REFERENCES public.profiles(id) NOT NULL,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.case_sla_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view sla events" ON public.case_sla_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('admin', 'case_manager', 'nurse')
    )
  );

CREATE POLICY "Staff can insert sla events" ON public.case_sla_events
  FOR INSERT WITH CHECK (
    auth.uid() = actor_id AND
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('admin', 'case_manager', 'nurse')
    )
  );

-- Allow nurses and case managers to update cases they are assigned to
CREATE POLICY "Nurses can update their assigned cases" ON public.cases
  FOR UPDATE USING (
    auth.uid() = assigned_nurse_id OR
    auth.uid() = assigned_case_manager_id
  );

-- ============================================
-- Phase 2.2 — Caregiver Profiles and Earnings
-- ============================================

-- 4. Caregiver professional profiles
CREATE TABLE IF NOT EXISTS public.caregiver_profiles (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL UNIQUE,
  specialty TEXT,
  license_number TEXT,
  languages TEXT[] DEFAULT '{}',
  availability TEXT CHECK (availability IN ('full_time', 'part_time', 'on_call')) DEFAULT 'full_time',
  consultation_fee_aed DECIMAL(10,2),
  bio TEXT,
  verified_at TIMESTAMP WITH TIME ZONE,
  verified_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.caregiver_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Caregivers can view and manage their own profile" ON public.caregiver_profiles
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can manage all caregiver profiles" ON public.caregiver_profiles
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- 5. Caregiver earnings per case — 20% SANAD fee by default
CREATE TABLE IF NOT EXISTS public.caregiver_earnings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  case_id UUID REFERENCES public.cases(id) ON DELETE SET NULL,
  caregiver_id UUID REFERENCES public.profiles(id) NOT NULL,
  total_bill_aed DECIMAL(10,2) NOT NULL,
  sanadee_fee_pct DECIMAL(5,2) NOT NULL DEFAULT 20.0,
  caregiver_amount_aed DECIMAL(10,2) NOT NULL,
  sanadee_earned_aed DECIMAL(10,2) NOT NULL,
  status TEXT CHECK (status IN ('pending', 'processing', 'paid')) DEFAULT 'pending',
  paid_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.caregiver_earnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Caregivers can view their own earnings" ON public.caregiver_earnings
  FOR SELECT USING (auth.uid() = caregiver_id);

CREATE POLICY "Admins can manage all earnings" ON public.caregiver_earnings
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- ============================================
-- Indexes
-- ============================================

CREATE INDEX IF NOT EXISTS idx_cases_assigned_nurse ON public.cases(assigned_nurse_id) WHERE assigned_nurse_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cases_assigned_cm ON public.cases(assigned_case_manager_id) WHERE assigned_case_manager_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_sla_events_case_id ON public.case_sla_events(case_id);
CREATE INDEX IF NOT EXISTS idx_sla_events_actor ON public.case_sla_events(actor_id);
CREATE INDEX IF NOT EXISTS idx_caregiver_profiles_user_id ON public.caregiver_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_caregiver_earnings_caregiver_id ON public.caregiver_earnings(caregiver_id);
CREATE INDEX IF NOT EXISTS idx_caregiver_earnings_case_id ON public.caregiver_earnings(case_id);
