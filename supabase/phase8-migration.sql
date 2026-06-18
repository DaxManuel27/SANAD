-- ============================================================
-- SANAD Phase 8 Migration
-- 1:1 design-doc alignment: follow-up fix, HCO→Charity flow,
-- direct medical advice, push-notification removal
-- Run in Supabase SQL Editor after all previous migrations
-- ============================================================

-- ── 1. follow_ups: allow satisfaction_check type (used by cron + admin panel) ──
ALTER TABLE public.follow_ups DROP CONSTRAINT IF EXISTS follow_ups_type_check;
ALTER TABLE public.follow_ups ADD CONSTRAINT follow_ups_type_check
  CHECK (type IN ('call', 'email', 'message', 'satisfaction_check'));

-- ── 2. HCO→Charity flow (SANADEE charity pillar, HCO → Charity) ──────────────
ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS referral_source TEXT
    CHECK (referral_source IN ('patient', 'charity', 'hco', 'insurance'))
    DEFAULT 'patient',
  ADD COLUMN IF NOT EXISTS referring_provider_id UUID REFERENCES public.providers(id);

CREATE INDEX IF NOT EXISTS idx_cases_referral_source
  ON public.cases(referral_source) WHERE referral_source <> 'patient';

-- Charity endorsement of an HCO-referred case
ALTER TABLE public.charity_support DROP CONSTRAINT IF EXISTS charity_support_status_check;
ALTER TABLE public.charity_support ADD CONSTRAINT charity_support_status_check
  CHECK (status IN ('approved', 'pending', 'declined', 'endorsed'));
ALTER TABLE public.charity_support ADD COLUMN IF NOT EXISTS endorsed_at TIMESTAMPTZ;

-- Charities may update their own support records (e.g. endorse)
DROP POLICY IF EXISTS "Charities can update their own support records" ON public.charity_support;
CREATE POLICY "Charities can update their own support records" ON public.charity_support
  FOR UPDATE USING (auth.uid() = charity_id);

-- Charities need read access to open cases to browse/endorse them.
-- (No charity SELECT policy existed on cases before this migration.)
DROP POLICY IF EXISTS "Charities can view open cases" ON public.cases;
CREATE POLICY "Charities can view open cases" ON public.cases
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'charity'
    )
    AND status IN ('pending', 'under_review', 'external_review', 'active')
  );

-- ── 3. Direct medical advice (TVCD "Medical Consultation", no referral) ──────
ALTER TABLE public.case_reviews DROP CONSTRAINT IF EXISTS case_reviews_review_type_check;
ALTER TABLE public.case_reviews ADD CONSTRAINT case_reviews_review_type_check
  CHECK (review_type IN ('internal', 'external', 'test_request', 'assignment',
                         'nurse_assignment', 'cm_assignment', 'direct_advice'));

-- ── 4. Push notifications removed (out of design-doc scope) ──────────────────
ALTER TABLE public.profiles DROP COLUMN IF EXISTS expo_push_token;
