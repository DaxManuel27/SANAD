-- ============================================================
-- SANAD Phase 9 Migration
-- 1:1 design-doc alignment: notification channel audit trail,
-- international referral network, email-to-case intake
-- Run in Supabase SQL Editor after phase8-migration.sql
-- ============================================================

-- ── 1. messages: delivery channel audit trail (TVCD "all communication
--       messages are saved and archived for future reference") ───────────────
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS channel TEXT
    CHECK (channel IN ('in_app', 'email', 'whatsapp'))
    DEFAULT 'in_app';

-- ── 2. International referral network (SANADEE "International affiliation
--       network" under the SANADEE Operating Project Network) ────────────────
ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS referral_network TEXT
    CHECK (referral_network IN ('local', 'international')),
  ADD COLUMN IF NOT EXISTS referred_provider_id UUID REFERENCES public.providers(id);

ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS country TEXT;

CREATE INDEX IF NOT EXISTS idx_providers_international
  ON public.providers(is_international) WHERE is_international = TRUE;

-- ── 3. Email-to-case intake (SANADEE access channels: platform / call
--       centre / email) ──────────────────────────────────────────────────────
ALTER TABLE public.cases DROP CONSTRAINT IF EXISTS cases_referral_source_check;
ALTER TABLE public.cases ADD CONSTRAINT cases_referral_source_check
  CHECK (referral_source IN ('patient', 'charity', 'hco', 'insurance', 'email'));

CREATE TABLE IF NOT EXISTS public.email_intakes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_email TEXT NOT NULL,
  from_name TEXT,
  subject TEXT,
  body TEXT,
  matched_user_id UUID REFERENCES public.profiles(id),
  case_id UUID REFERENCES public.cases(id),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'converted', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.email_intakes ENABLE ROW LEVEL SECURITY;

-- Admin-only access; the intake webhook writes via the service role.
DROP POLICY IF EXISTS "Admins manage email intakes" ON public.email_intakes;
CREATE POLICY "Admins manage email intakes" ON public.email_intakes
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );
