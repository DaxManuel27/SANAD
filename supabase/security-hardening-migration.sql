-- SANAD — security hardening migration (privilege escalation fixes)
-- Run in the Supabase SQL Editor (idempotent; safe to re-run).
--
-- Closes two CRITICAL privilege-escalation paths found in the security audit:
--   1. Signup role injection — handle_new_user() copied role from
--      raw_user_meta_data, which is client-controlled in auth.signUp(). Anyone
--      could sign up as 'admin'. Now hard-forced to 'patient'; staff/charity/
--      insurance accounts are provisioned only via the admin service-role routes.
--   2. Self role escalation — the "Users can update their own profile" policy had
--      no column guard, so a user could UPDATE their own row to role='admin'.
--      A trigger now blocks any role change unless the actor is an admin (or the
--      service role, where auth.uid() is null).

-- 1. Self-signup always creates a patient. Never trust client metadata role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'phone',
    'patient'   -- hard-forced; do NOT read role from client-supplied metadata
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 2. Block role changes by anyone who isn't an admin.
--    Service-role updates (admin routes) run with auth.uid() = null and are
--    allowed; admin users updating roles via RoleSwitcher are allowed; everyone
--    else is blocked from changing the role column.
create or replace function public.prevent_unauthorized_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if auth.uid() is not null
       and not exists (
         select 1 from public.profiles p
         where p.id = auth.uid() and p.role = 'admin'
       )
    then
      raise exception 'Not authorized to change profile role';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_change on public.profiles;
create trigger trg_prevent_role_change
  before update on public.profiles
  for each row
  execute function public.prevent_unauthorized_role_change();
