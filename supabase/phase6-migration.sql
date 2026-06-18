-- ============================================
-- SANAD Phase 6 Migration
-- Run this in Supabase SQL Editor AFTER phase5-migration.sql
-- ============================================

-- ============================================
-- Phase 6.1 — Stripe Billing Columns
-- ============================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS customer_id TEXT,
  ADD COLUMN IF NOT EXISTS price_id TEXT,
  ADD COLUMN IF NOT EXISTS has_access BOOLEAN DEFAULT FALSE NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_customer_id
  ON public.profiles(customer_id) WHERE customer_id IS NOT NULL;

-- ============================================
-- Phase 6.2 — Document Storage RLS
-- ============================================

-- Bucket must be created manually in Supabase Dashboard:
-- Storage → New bucket → name: "documents", public: false

-- RLS policies for the documents table
-- (table already exists from original schema.sql)

-- Drop existing policies first to allow re-runs
DROP POLICY IF EXISTS "Users can view their own documents" ON public.documents;
DROP POLICY IF EXISTS "Users can upload their own documents" ON public.documents;
DROP POLICY IF EXISTS "Admins can view all documents" ON public.documents;
DROP POLICY IF EXISTS "Users can delete their own documents" ON public.documents;

CREATE POLICY "Users can view their own documents" ON public.documents
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can upload their own documents" ON public.documents
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own documents" ON public.documents
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all documents" ON public.documents
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('admin', 'case_manager', 'nurse')
    )
  );

-- Indexes for documents table
CREATE INDEX IF NOT EXISTS idx_documents_user_id ON public.documents(user_id);
CREATE INDEX IF NOT EXISTS idx_documents_case_id ON public.documents(case_id) WHERE case_id IS NOT NULL;
