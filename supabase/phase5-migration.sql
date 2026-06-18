-- ============================================
-- SANAD Phase 5 Migration
-- Run this in Supabase SQL Editor AFTER phase4-migration.sql
-- ============================================

-- ============================================
-- Phase 5.1 — Chronic Disease / BUPA Workflow
-- ============================================

-- 1. Mark cases as chronic (BUPA managed-care flow)
ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS is_chronic BOOLEAN DEFAULT FALSE NOT NULL;

CREATE INDEX IF NOT EXISTS idx_cases_is_chronic ON public.cases(is_chronic)
  WHERE is_chronic = TRUE;

-- 2. Expo push token on profiles (Phase 5.5 mobile app)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS expo_push_token TEXT;

-- 3. Prescriptions — ongoing medications for chronic patients
CREATE TABLE IF NOT EXISTS public.prescriptions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL,
  medication TEXT NOT NULL,
  dosage TEXT NOT NULL,
  instructions TEXT,
  refill_frequency_days INTEGER NOT NULL DEFAULT 30,
  last_dispensed_at TIMESTAMP WITH TIME ZONE,
  next_due_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_by UUID REFERENCES public.profiles(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

-- Patients can view their own case prescriptions
CREATE POLICY "Patients can view their own prescriptions" ON public.prescriptions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.cases c
      WHERE c.id = case_id AND c.user_id = auth.uid()
    )
  );

-- Admin, case_manager, nurse can manage all prescriptions
CREATE POLICY "Staff can manage prescriptions" ON public.prescriptions
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('admin', 'case_manager', 'nurse')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('admin', 'case_manager', 'nurse')
    )
  );

-- 4. Lab schedules — recurring tests for chronic disease management
CREATE TABLE IF NOT EXISTS public.lab_schedules (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL,
  test_type TEXT NOT NULL,
  due_date DATE NOT NULL,
  status TEXT CHECK (status IN ('pending', 'completed', 'overdue', 'cancelled'))
    DEFAULT 'pending' NOT NULL,
  results_url TEXT,
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.lab_schedules ENABLE ROW LEVEL SECURITY;

-- Patients can view their own lab schedules
CREATE POLICY "Patients can view their own lab schedules" ON public.lab_schedules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.cases c
      WHERE c.id = case_id AND c.user_id = auth.uid()
    )
  );

-- Admin, case_manager, nurse can manage all lab schedules
CREATE POLICY "Staff can manage lab schedules" ON public.lab_schedules
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('admin', 'case_manager', 'nurse')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('admin', 'case_manager', 'nurse')
    )
  );

-- ============================================
-- Indexes
-- ============================================

CREATE INDEX IF NOT EXISTS idx_prescriptions_case_id ON public.prescriptions(case_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_next_due ON public.prescriptions(next_due_at)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_lab_schedules_case_id ON public.lab_schedules(case_id);
CREATE INDEX IF NOT EXISTS idx_lab_schedules_due_date ON public.lab_schedules(due_date)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_lab_schedules_status ON public.lab_schedules(status);
