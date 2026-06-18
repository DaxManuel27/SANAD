-- SANAD — performance indexes (read scaling)
-- Run in the Supabase SQL Editor. Safe/idempotent.
--
-- Load testing showed the cases list query slows as the table grows: the common
-- read is `... where user_id = auth.uid() (via RLS) order by created_at desc
-- limit 20`. Today only idx_cases_user_id (user_id alone) exists, so Postgres
-- filters by user_id then SORTS by created_at. A composite index serves the
-- filter + ordering directly (index scan, no sort).
--
-- Note: the table is empty pre-launch so a plain CREATE INDEX is instant. On an
-- already-populated production table, use CREATE INDEX CONCURRENTLY to avoid a
-- write lock.

-- Patient dashboard + RLS-filtered case reads (user_id = auth.uid(), newest first)
create index if not exists idx_cases_user_created
  on public.cases (user_id, created_at desc);

-- Admin / staff case lists (no user filter, newest first)
create index if not exists idx_cases_created_at
  on public.cases (created_at desc);
