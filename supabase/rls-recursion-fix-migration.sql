-- SANAD — fix infinite recursion (Postgres 42P17) in profiles RLS
-- Run in the Supabase SQL Editor (idempotent; safe to re-run).
--
-- BUG (found via load testing): the "Admins can view/update all profiles"
-- policies on `profiles` evaluated `EXISTS (SELECT 1 FROM profiles ...)` —
-- i.e. a profiles policy that queries profiles, which recurses. Because many
-- other tables (cases, etc.) gate access with `EXISTS (SELECT 1 FROM profiles
-- WHERE id = auth.uid() AND role ...)`, ANY role-checked read on those tables
-- invoked the recursive profiles policy and failed with HTTP 500. This broke
-- reads for every user, not just under load.
--
-- FIX: do the admin check in a SECURITY DEFINER function (runs as owner →
-- bypasses RLS → no recursion), mirroring is_sanad_staff().

create or replace function public.is_sanad_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- Replace the two self-referential profiles policies.
drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Admins can view all profiles"
  on public.profiles for select
  to authenticated
  using (public.is_sanad_admin());

drop policy if exists "Admins can update all profiles" on public.profiles;
create policy "Admins can update all profiles"
  on public.profiles for update
  to authenticated
  using (public.is_sanad_admin());

-- Note: other tables' policies still use inline `EXISTS (SELECT FROM profiles
-- WHERE id = auth.uid() ...)`. Those are safe now that profiles policies no
-- longer recurse, and Postgres evaluates them once per query (InitPlan), not
-- per row. They can later be migrated to is_sanad_admin()/is_sanad_staff() for
-- tidiness, but it is not required for correctness.
