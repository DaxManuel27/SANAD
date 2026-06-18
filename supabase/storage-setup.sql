-- SANAD — Supabase Storage bucket setup (PRIVATE buckets + signed URLs)
-- Run this in the Supabase SQL Editor on every project (dev + prod).
-- Idempotent: safe to re-run. If you ran the earlier PUBLIC version, re-run this
-- to flip the buckets to private and replace the policies.
--
-- Buckets:
--   documents        — medical reports, diagnostic images, prescriptions
--                      path scheme: "<user-id>/<file>"
--   chat-attachments — image/file/voice/video sent in case chat
--                      path scheme: "<case-id>/<file>"
--
-- Files are PHI, so buckets are PRIVATE. Nothing is served by public URL:
--   • Web reads go through GET /api/files (service role + explicit authz, signs
--     a short-lived URL and redirects).
--   • Mobile (patient-only) reads call supabase.storage.createSignedUrl(), which
--     is gated by the RLS SELECT policies below.
-- The DB stores the object PATH (not a URL) in documents.file_url and
-- messages.attachment_urls.

-- 1. Buckets, private.
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false),
       ('chat-attachments', 'chat-attachments', false)
on conflict (id) do update set public = false;

-- 2. Staff helper (admin / case manager / nurse / caregiver).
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

-- 3. Reset any prior SANAD storage policies so this script is idempotent.
drop policy if exists "Users manage their own storage objects" on storage.objects;
drop policy if exists "sanad_documents_owner_all" on storage.objects;
drop policy if exists "sanad_documents_owner_select" on storage.objects;
drop policy if exists "sanad_chat_member_select" on storage.objects;
drop policy if exists "sanad_chat_member_insert" on storage.objects;

-- 4. documents — patients only touch their own folder. (Staff view via /api/files
--    using the service role, so they don't need a storage RLS grant here.)
create policy "sanad_documents_owner_all"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 5. chat-attachments — case participants and SANAD staff. Folder = case id.
--    Both patients (web + mobile) and staff (web) upload via the user client,
--    so the membership check covers insert and select.
create policy "sanad_chat_member_select"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'chat-attachments'
    and (
      public.is_sanad_staff()
      or exists (
        select 1 from public.cases c
        where c.id::text = (storage.foldername(name))[1]
          and (c.user_id = auth.uid() or c.assigned_doctor_id = auth.uid())
      )
    )
  );

create policy "sanad_chat_member_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'chat-attachments'
    and (
      public.is_sanad_staff()
      or exists (
        select 1 from public.cases c
        where c.id::text = (storage.foldername(name))[1]
          and (c.user_id = auth.uid() or c.assigned_doctor_id = auth.uid())
      )
    )
  );
