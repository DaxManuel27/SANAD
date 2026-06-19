-- ============================================================
-- Phase 14 — support_tickets (Online support form persistence)
--
-- TVCD lists "Online support" as a user-experience requirement. The support
-- form (components/sanad/SupportWidget.tsx → POST /api/support) previously
-- emailed submissions via Resend. Resend has been removed from the stack, so
-- submissions are now persisted to this table instead.
--
-- Writes happen through the service-role client in the API route (so an
-- unauthenticated visitor can file a ticket without a public INSERT policy —
-- no anon writes, matching security-hardening-migration.sql). Reads are
-- admin-only via RLS.
--
-- Run in the Supabase SQL Editor after phase13.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'closed')),
  related_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS support_tickets_status_created_idx
  ON public.support_tickets (status, created_at DESC);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

-- Admins may read/manage tickets. No INSERT policy: the API route inserts via
-- the service-role client, which bypasses RLS. Regular/anon users cannot read.
DROP POLICY IF EXISTS support_tickets_admin_all ON public.support_tickets;
CREATE POLICY support_tickets_admin_all
  ON public.support_tickets
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );
