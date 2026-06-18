-- ============================================================
-- SANAD Phase 12 Migration
-- Mobile push notifications: per-device Expo push tokens.
-- (phase5 added profiles.expo_push_token; phase8 dropped it. This replaces it
--  with a multi-device table so one patient can have several devices.)
-- Run in Supabase SQL Editor after all previous migrations.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.device_tokens (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  expo_token text NOT NULL UNIQUE,
  platform text CHECK (platform IN ('ios', 'android', 'web')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_tokens_user ON public.device_tokens(user_id);

ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;

-- A user can read/insert/update/delete only their own device tokens.
-- (The server notify layer uses the service-role client, which bypasses RLS
--  to read every recipient's tokens when sending push.)
DROP POLICY IF EXISTS "Users manage own device tokens" ON public.device_tokens;
CREATE POLICY "Users manage own device tokens"
  ON public.device_tokens FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
