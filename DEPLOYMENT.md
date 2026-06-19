# SANAD — Deployment Runbook (Pilot Launch)

This is the step-by-step guide to take SANAD from "code-complete" to **running for pilot users**. Scope is a pilot production launch of the **web platform** on **Vercel + Supabase**. The mobile Expo app and WhatsApp are out of scope (WhatsApp is env-gated and degrades gracefully to email/in-app).

**Code gate:** `npm run build` passes (production build exit 0) and `npx tsc --noEmit` is clean. The remaining work below is infrastructure + release steps.

> Do the steps in order. Steps 1–4 are one-time backend setup; 6–7 are every release.

---

## 1. Apply database migrations (Supabase SQL editor)

Run **in order**. On a fresh project, start from the baseline; on an existing project, run only the ones not yet applied.

```
schema.sql
phase1-migration.sql
phase2-migration.sql
phase3-migration.sql
phase4-migration.sql
phase5-migration.sql
phase6-migration.sql
phase8-migration.sql
phase9-migration.sql
phase10-migration.sql
phase-c7-migration.sql            # external committee — if not already applied
phase-remaining-migration.sql     # ICD / sponsor / feedback etc. — if not already applied
phase12-migration.sql             # device_tokens (mobile push) — if mobile app is deployed
```

`phase10-migration.sql` is idempotent (safe to re-run). It removes the appointments table, adds the `agent` role + `cases.intake_channel`, the Government-TTT columns, and makes `charity_support.charity_id` nullable.

**Verify (run in SQL editor):**
```sql
-- new columns exist
select column_name from information_schema.columns
where table_name='cases'
  and column_name in ('intake_channel','is_travel_abroad','treatment_country','ttt_status');

-- agent role allowed, appointments gone, charity_id nullable
select pg_get_constraintdef(oid) from pg_constraint where conname='profiles_role_check';
select to_regclass('public.appointments');                       -- expect NULL
select is_nullable from information_schema.columns
where table_name='charity_support' and column_name='charity_id'; -- expect YES
```

## 2. Create Supabase Storage buckets

Uploads use **Supabase Storage** (not S3). Create two buckets:

| Bucket | Used by | Notes |
|---|---|---|
| `documents` | `app/api/documents/upload/route.ts` | paths are `${user.id}/<file>`; served via `getPublicUrl` |
| `chat-attachments` | `components/sanad/CaseChat.tsx` | images, files, voice & video clips |

Policies: authenticated insert restricted to the user's own `${user.id}/…` prefix; read access sufficient for `getPublicUrl` to resolve. Add the production origin to the bucket **CORS** allow-list (chat records voice/video in the browser and uploads directly).

## 3. Environment variables

Set these in **Vercel → Project → Settings → Environment Variables** (Production scope) and mirror locally in `.env.local`.

| Variable | Purpose | Required? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | ✅ |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client auth | ✅ |
| `SUPABASE_SERVICE_ROLE_KEY` | server-side admin (case-creation-on-behalf, invites) | ✅ |
| `NEXT_PUBLIC_SITE_URL` and `SITE_URL` | absolute links in emails & the Share button | ✅ set to prod domain |
| `RESEND_API_KEY` | email notifications (`libs/resend.ts`, `libs/notify.ts`) | ✅ for email |
| `CRON_SECRET` | secures `/api/cron/reminders` and `/api/follow-ups/send`; Vercel cron auto-sends `Authorization: Bearer $CRON_SECRET` | ✅ |
| `EMAIL_INTAKE_SECRET` | guards the inbound email-intake webhook | only if email intake enabled |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `TWILIO_CONTENT_*` | WhatsApp channel via Twilio; unset = no-op fallback to email/in-app | optional (deferred) |
| `OPENAI_API_KEY` | not used by current code (AI chat removed) | omit |

⚠️ Never commit `.env.local` (it is gitignored) — the service-role key must not land in git.

## 4. Supabase Auth configuration

- **Site URL** and **Redirect URLs** → the production domain. The OAuth/callback handler is `app/api/auth/callback/route.ts`; login redirects use `?redirect=`.
- Configure **email sending** (Supabase SMTP or the built-in provider) so **invite emails work** — agent and charity intake call `auth.admin.inviteUserByEmail` (`app/api/agent/create-case/route.ts`, `app/api/charity/create-patient/route.ts`).
- Set signup/email-confirmation behavior to match the intended onboarding.

## 5. Seed roles / first users

- Create the founder **admin**: `update public.profiles set role='admin' where id='<auth-user-id>';`
- From `/admin/users`, create caregivers/charities and promote staff to `case_manager`, `nurse`, `agent`, `insurance_company` via the role switcher.

## 6. Release hygiene (each release)

- Review the full working-tree diff before committing — it currently mixes the design-parity work with **pre-existing uncommitted edits** (`components/sanad/CaseCreation.tsx`, `components/sanad/PatientDashboard.tsx`, `messages/en.json`, `messages/ar.json`).
- Commit on a **feature branch** and open a PR; do not push directly to `main`.

## 7. Build & deploy (Vercel)

1. `npm run build` locally with prod-shaped env (already verified green).
2. Connect the repo to Vercel; add all env vars from step 3 (Production).
3. Deploy.
4. Confirm the two crons from `vercel.json` (`/api/cron/reminders` @ 07:00, `/api/follow-ups/send` @ 08:00) are registered and that `CRON_SECRET` is set so they authenticate.

## 8. Recommended before real patient data (fast-follow OK for a closed pilot)

- **Error monitoring** (e.g. Sentry) — none today.
- **RLS audit** of new policies: `agent` view/insert on `cases`, and the now-nullable `charity_support.charity_id`.
- **PHI note:** chat transport is TLS (Supabase Realtime); at-rest encryption of `messages.content` is not implemented — a documented gap, acceptable for a pilot.

---

## Post-deploy smoke test (run against the live URL)

1. **Auth** — sign up a patient, log in, land on `/dashboard`; confirm no appointment UI or links anywhere.
2. **Case submit** — create a case (ICD dropdown works); it appears in `/admin/cases`.
3. **Uploads** — upload a document and send a chat attachment (image + voice); both store and reopen (confirms buckets + CORS).
4. **Email** — admin opens a case on a patient's behalf; the notification email arrives with working links (confirms Resend + `SITE_URL`).
5. **Call-centre (A1)** — promote a user to `agent`; `/agent` loads; "Log a call" creates a case with `intake_channel='call_centre'`, sends the patient invite, and shows in `/admin/cases` + the Intake-Channels report.
6. **Government TTT (A2)** — in `/admin/cases/[id]`, mark a case as Government TTT; the patient case page shows the TTT banner and `/admin/reports` → "Funding Sponsors & TTT" counts it.
7. **Cron** — `curl` `/api/cron/reminders` without auth → 401; with `Authorization: Bearer $CRON_SECRET` → 200.
8. **i18n / RTL** — toggle Arabic in the header; layout flips to RTL and strings translate.
