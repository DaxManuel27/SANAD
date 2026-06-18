-- ============================================
-- SANAD Phase 3 Migration
-- Run this in Supabase SQL Editor AFTER phase2-migration.sql
-- ============================================

-- ============================================
-- Phase 3.1 — Insurance Company Role and Portal
-- ============================================

-- 1. Expand role enum to include insurance_company
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('patient', 'caregiver', 'charity', 'admin', 'case_manager', 'nurse', 'insurance_company'));

-- 2. Link patients to insurance companies at the profile level
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS insurance_company_id UUID REFERENCES public.profiles(id);

-- 3. Link cases to an insurance company
ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS insurance_company_id UUID REFERENCES public.profiles(id);

-- 4. Insurance agreements table — one row per insurer–patient relationship
CREATE TABLE IF NOT EXISTS public.insurance_agreements (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  insurance_company_id UUID REFERENCES public.profiles(id) NOT NULL,
  patient_id UUID REFERENCES public.profiles(id) NOT NULL,
  policy_number TEXT,
  annual_fee_usd DECIMAL(10,2),
  service_fee_pct DECIMAL(5,2) NOT NULL DEFAULT 20.0,
  status TEXT CHECK (status IN ('active', 'suspended', 'expired')) DEFAULT 'active',
  start_date DATE,
  end_date DATE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (insurance_company_id, patient_id)
);

ALTER TABLE public.insurance_agreements ENABLE ROW LEVEL SECURITY;

-- Insurance companies can see and manage their own agreements
CREATE POLICY "Insurance companies manage their agreements" ON public.insurance_agreements
  USING (auth.uid() = insurance_company_id)
  WITH CHECK (auth.uid() = insurance_company_id);

-- Patients can view their own agreements
CREATE POLICY "Patients can view their own agreements" ON public.insurance_agreements
  FOR SELECT USING (auth.uid() = patient_id);

-- Admins can manage all agreements
CREATE POLICY "Admins can manage all insurance agreements" ON public.insurance_agreements
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  );

-- 5. Allow insurance companies to view their linked patients
CREATE POLICY "Insurance companies can view their members" ON public.profiles
  FOR SELECT USING (
    insurance_company_id = auth.uid() OR
    auth.uid() = id
  );

-- 6. Allow insurance companies to view their linked cases
CREATE POLICY "Insurance companies can view their linked cases" ON public.cases
  FOR SELECT USING (
    auth.uid() = insurance_company_id
  );

-- ============================================
-- Indexes
-- ============================================

CREATE INDEX IF NOT EXISTS idx_profiles_insurance_company_id ON public.profiles(insurance_company_id) WHERE insurance_company_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cases_insurance_company_id ON public.cases(insurance_company_id) WHERE insurance_company_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_insurance_agreements_company_id ON public.insurance_agreements(insurance_company_id);
CREATE INDEX IF NOT EXISTS idx_insurance_agreements_patient_id ON public.insurance_agreements(patient_id);
CREATE INDEX IF NOT EXISTS idx_insurance_agreements_status ON public.insurance_agreements(status);
