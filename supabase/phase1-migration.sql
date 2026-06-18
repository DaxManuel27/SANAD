-- ============================================
-- SANAD Phase 1 Migration
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. Expand case status to include review stages
ALTER TABLE public.cases
  DROP CONSTRAINT IF EXISTS cases_status_check;

ALTER TABLE public.cases
  ADD CONSTRAINT cases_status_check
  CHECK (status IN ('pending', 'under_review', 'external_review', 'active', 'completed', 'cancelled'));

-- 2. Add affordability & case type fields to cases
ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS payment_type TEXT CHECK (payment_type IN ('self_pay', 'insured', 'co_pay', 'charity_needed')),
  ADD COLUMN IF NOT EXISTS case_type TEXT CHECK (case_type IN ('cold', 'emergency', 'chronic')) DEFAULT 'cold',
  ADD COLUMN IF NOT EXISTS affordability_level TEXT CHECK (affordability_level IN ('full', 'partial', 'none')) DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS needs_charity_matching BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS charity_matched_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS charity_matched_by UUID REFERENCES public.profiles(id);

-- 3. Add charity patient registration link to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS registered_by_charity_id UUID REFERENCES public.profiles(id);

-- Expand role enum to include case_manager and nurse
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('patient', 'caregiver', 'charity', 'admin', 'case_manager', 'nurse'));

-- 4. Case reviews table (internal + external committee notes)
CREATE TABLE IF NOT EXISTS public.case_reviews (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL,
  reviewer_id UUID REFERENCES public.profiles(id) NOT NULL,
  review_type TEXT CHECK (review_type IN ('internal', 'external', 'test_request', 'assignment')) NOT NULL,
  notes TEXT,
  requested_tests TEXT[],
  outcome TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.case_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage case reviews" ON public.case_reviews
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin', 'case_manager', 'nurse')));

CREATE POLICY "Admins can insert case reviews" ON public.case_reviews
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin', 'case_manager', 'nurse')));

-- 5. Charity support log table (replaces loose message-based support)
CREATE TABLE IF NOT EXISTS public.charity_support (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL,
  charity_id UUID REFERENCES public.profiles(id) NOT NULL,
  amount_aed DECIMAL(10,2),
  support_type TEXT CHECK (support_type IN ('full', 'partial')) DEFAULT 'full',
  notes TEXT,
  status TEXT CHECK (status IN ('approved', 'pending', 'declined')) DEFAULT 'approved',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.charity_support ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Charities can view their own support records" ON public.charity_support
  FOR SELECT USING (auth.uid() = charity_id);

CREATE POLICY "Charities can insert support records" ON public.charity_support
  FOR INSERT WITH CHECK (auth.uid() = charity_id);

CREATE POLICY "Admins can view all support records" ON public.charity_support
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

-- 6. Update cases RLS: allow caregiver to see cases assigned to them (not all pending)
-- Drop the old broad caregiver policy
DROP POLICY IF EXISTS "Caregivers can view assigned cases" ON public.cases;

-- New: caregivers only see cases assigned specifically to them
CREATE POLICY "Caregivers can view assigned cases" ON public.cases
  FOR SELECT USING (
    auth.uid() = assigned_doctor_id OR
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'case_manager', 'nurse'))
  );

-- 7. Allow charities to see patients they registered
CREATE POLICY "Charities can view their registered patients" ON public.profiles
  FOR SELECT USING (
    registered_by_charity_id = auth.uid() OR
    auth.uid() = id
  );

-- 8. Add indexes for new columns
CREATE INDEX IF NOT EXISTS idx_cases_needs_charity ON public.cases(needs_charity_matching) WHERE needs_charity_matching = TRUE;
CREATE INDEX IF NOT EXISTS idx_cases_status_extended ON public.cases(status);
CREATE INDEX IF NOT EXISTS idx_case_reviews_case_id ON public.case_reviews(case_id);
CREATE INDEX IF NOT EXISTS idx_profiles_charity_id ON public.profiles(registered_by_charity_id);
CREATE INDEX IF NOT EXISTS idx_charity_support_case_id ON public.charity_support(case_id);
CREATE INDEX IF NOT EXISTS idx_charity_support_charity_id ON public.charity_support(charity_id);

-- 9. Allow admin to update cases with new status values (policy already exists, just ensuring)
-- Allow admin to insert case reviews
CREATE POLICY "Admins can update case reviews" ON public.case_reviews
  FOR UPDATE USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin', 'case_manager', 'nurse')));
