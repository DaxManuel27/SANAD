-- SANAD — RLS coverage fix
-- Run in the Supabase SQL Editor (idempotent; safe to re-run).
--
-- Closes gaps found in the RLS coverage audit:
--   • case_feedback, prescription_deliveries, charity_preferences were created
--     by phase-remaining-migration.sql WITHOUT enabling RLS — meaning the public
--     anon key could read/write every row (PHI exposure). Enable RLS + policies.
--   • device_tokens, external_reviewers had RLS enabled but NO policy (locked to
--     service-role only). Add the intended access policies.

-- Shared staff helper (also defined in storage-setup.sql; re-declared so this
-- migration is self-contained).
create or replace function public.is_sanad_staff()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('admin', 'case_manager', 'nurse', 'caregiver')
  );
$$;

-- ============================================================
-- case_feedback — patient owns their feedback; staff can read.
-- ============================================================
alter table public.case_feedback enable row level security;

drop policy if exists "case_feedback_patient_all" on public.case_feedback;
create policy "case_feedback_patient_all"
  on public.case_feedback for all
  to authenticated
  using (patient_id = auth.uid())
  with check (patient_id = auth.uid());

drop policy if exists "case_feedback_staff_select" on public.case_feedback;
create policy "case_feedback_staff_select"
  on public.case_feedback for select
  to authenticated
  using (public.is_sanad_staff());

-- ============================================================
-- prescription_deliveries — staff manage; patient reads their own
-- (delivery → prescription → case → patient).
-- ============================================================
alter table public.prescription_deliveries enable row level security;

drop policy if exists "prescription_deliveries_staff_all" on public.prescription_deliveries;
create policy "prescription_deliveries_staff_all"
  on public.prescription_deliveries for all
  to authenticated
  using (public.is_sanad_staff())
  with check (public.is_sanad_staff());

drop policy if exists "prescription_deliveries_patient_select" on public.prescription_deliveries;
create policy "prescription_deliveries_patient_select"
  on public.prescription_deliveries for select
  to authenticated
  using (
    exists (
      select 1
      from public.prescriptions pr
      join public.cases c on c.id = pr.case_id
      where pr.id = prescription_deliveries.prescription_id
        and c.user_id = auth.uid()
    )
  );

-- ============================================================
-- charity_preferences — charity owns its row; staff can read (for matching).
-- ============================================================
alter table public.charity_preferences enable row level security;

drop policy if exists "charity_preferences_owner_all" on public.charity_preferences;
create policy "charity_preferences_owner_all"
  on public.charity_preferences for all
  to authenticated
  using (charity_id = auth.uid())
  with check (charity_id = auth.uid());

drop policy if exists "charity_preferences_staff_select" on public.charity_preferences;
create policy "charity_preferences_staff_select"
  on public.charity_preferences for select
  to authenticated
  using (public.is_sanad_staff());

-- ============================================================
-- device_tokens — RLS was on but had no policy. Users manage their own tokens.
-- ============================================================
alter table public.device_tokens enable row level security;

drop policy if exists "device_tokens_owner_all" on public.device_tokens;
create policy "device_tokens_owner_all"
  on public.device_tokens for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ============================================================
-- external_reviewers — RLS was on but had no policy. SANAD staff manage the
-- external committee workflow.
-- ============================================================
alter table public.external_reviewers enable row level security;

drop policy if exists "external_reviewers_staff_all" on public.external_reviewers;
create policy "external_reviewers_staff_all"
  on public.external_reviewers for all
  to authenticated
  using (public.is_sanad_staff())
  with check (public.is_sanad_staff());

-- ============================================================
-- Tighten over-permissive INSERT policies from schema.sql.
-- They were `WITH CHECK (true)` with no role clause, so the public anon key
-- could insert arbitrary rows (forge messages / pollute the activity log).
-- Restrict to authenticated requests; service-role writes (notify layer)
-- bypass RLS and are unaffected. Legitimate client inserts are all
-- authenticated, so this is non-breaking.
-- (Follow-up: further restrict messages to from_user_id = auth.uid() and
--  case participation once all insert sites are verified to set from_user_id.)
-- ============================================================
-- messages: authenticated users may only insert messages stamped with their own
-- identity (from_user_id = themselves). Closes message forgery/impersonation.
-- Verified non-breaking: all 9 user-session insert sites set from_user_id to the
-- sender; the 3 service-role sites (notify, insurance link/register) bypass RLS.
-- (Phase 2 — case-participation check — is documented in docs/phase2-message-rls.md.)
drop policy if exists "Anyone can send messages" on public.messages;
drop policy if exists "messages_authenticated_insert" on public.messages;
create policy "messages_authenticated_insert"
  on public.messages for insert
  to authenticated
  with check (from_user_id = auth.uid());

drop policy if exists "System can insert activity" on public.activity_log;
drop policy if exists "activity_log_authenticated_insert" on public.activity_log;
create policy "activity_log_authenticated_insert"
  on public.activity_log for insert
  to authenticated
  with check (true);
