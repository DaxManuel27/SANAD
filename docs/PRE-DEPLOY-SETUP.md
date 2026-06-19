# SANAD — Pre-Deploy Setup Runbook

Everything **you** must set up before deploying. The code work lives on the
`release-prep` branch; this runbook is the external/config/sign-off side that
only you can do (dashboards, accounts, secrets, migrations).

Work top to bottom. ☐ = do it · ⚡ = blocks the app from functioning · 🌐 = blocks
public launch only (soft/staging launch can proceed without it).

Companion docs: `SECURITY-AUDIT.md` (what was hardened), `DEPLOYMENT-TODO.md`,
`PRE-DEPLOY-CHECKLIST.md` (verification gate), `docs/whatsapp-activation.md`.

---

## 0. Code / branch ⚡
- ☐ Decide what Vercel builds. All real work is on **`release-prep`**; `origin/main`
  is the older restored state. Either **merge `release-prep` → `main`** (open the
  PR) or point the Vercel project at the `release-prep` branch. Deploying `main`
  as-is ships the wrong code.

---

## 1. Supabase — database & storage ⚡
- ☐ Create the production Supabase project (choose a region appropriate for UAE
  PHI / data-residency expectations).
- ☑ **DONE (verified 2026-06-18)** — all migrations run in order:
  `schema.sql` → `phase1..6,8,9,10,12` → `phase-c7` → `phase-remaining`
  → `storage-setup.sql` (private buckets) → `rls-fix-migration.sql`
  → `security-hardening-migration.sql`. Confirmed: role-escalation trigger
  active, RLS on for all PHI tables, messages insert = `from_user_id=auth.uid()`,
  buckets private. (Re-run the same set on any *new* project.)
- ☑ Verified — RLS is ON for every PHI table:
  ```sql
  select tablename, rowsecurity from pg_tables where schemaname='public'
   and tablename in ('cases','messages','documents','device_tokens',
   'prescriptions','lab_schedules','case_feedback','prescription_deliveries',
   'charity_preferences','external_reviewers') order by tablename;
  ```
  All should show `rowsecurity = true`.
- ☑ Verified — `documents` + `chat-attachments` buckets exist and are **private**.
- ☐ Turn on point-in-time recovery / take a baseline backup.
- ☐ Copy the project URL, **anon** key, and **service-role** key for §3.

---

## 2. Supabase — auth & compliance
- ☐ **Auth → Rate Limits:** tune sign-up / sign-in / OTP (this is the *only*
  control for `/login` + `/register`, which call Supabase directly from the
  browser). 🌐
- ☐ **Sign a Supabase BAA** (paid plan). This + Supabase AES-256 disk encryption
  is the at-rest PHI posture (decision in `SECURITY-AUDIT.md`). 🌐
- ☐ Confirm the Auth email templates / confirmation flow are set for your domain.

---

## 3. Vercel — hosting & env ⚡
- ☐ Create the Vercel project from the repo; set it to build the correct branch (§0).
- ☐ Set **all** environment variables (Production + Preview):
  ```env
  NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
  NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
  SUPABASE_SERVICE_ROLE_KEY=<service-role key>     # server-only, never NEXT_PUBLIC
  CRON_SECRET=<long random string>
  NEXT_PUBLIC_SITE_URL=https://<production-domain>
  # WhatsApp via Twilio (optional until activated — see §5):
  TWILIO_ACCOUNT_SID=
  TWILIO_AUTH_TOKEN=
  TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
  # Per-kind Content SIDs: TWILIO_CONTENT_<KIND>_EN/_AR
  ```
  > `NEXT_PUBLIC_*` are inlined at **build time** — after setting them you must
  > **redeploy** (this was the cause of the earlier "Failed to fetch" on signup).
- ☐ Configure the custom domain + TLS.
- ☐ **Firewall/WAF:** add rate-limit rules on `/api/*` (esp. `/api/intake/email`,
  `/api/support`, `/api/insurance/register`, `/api/cases/notify-submission`). 🌐
- ☐ Confirm the two cron jobs are scheduled (`vercel.json`: `/api/cron/reminders`,
  `/api/follow-ups/send`) and that they send the `CRON_SECRET` bearer.

---

## 4. Email — removed
- Email (Resend) has been removed from the stack. The app sends no provider
  email; notifications go via in-app + WhatsApp + push, and the support form
  persists to `support_tickets`. Nothing to provision.

---

## 5. WhatsApp activation 🌐 (Twilio — needs template approval, start early)
See `docs/whatsapp-activation.md` for detail. Code is complete (Twilio Content
Templates already supported); this is config + Twilio approval only. Order:
- ☐ Create a **Twilio account**; set up a **WhatsApp sender** (sandbox for testing,
  approved sender for production) → `TWILIO_WHATSAPP_FROM`.
- ☐ Grab `TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` from the Twilio Console.
- ☐ Create + get approval for **Content Templates** (case-submission, nurse 24hr,
  CM contact/guidance, lab result/abnormal, repeat-Rx, satisfaction) → set the
  per-kind `TWILIO_CONTENT_*_EN/_AR` Content SIDs. *Approval latency is the long pole — start first.*
- ☐ Capture WhatsApp **opt-in** in the registration consent.
- ☐ Set the `TWILIO_*` vars (§3), redeploy.
- ☐ Ensure patient `phone` values are **E.164** (`+9715XXXXXXXX`).

---

## 6. Mobile app (EAS) 🌐 (separate build path from web)
- ☐ Create an Expo/EAS account; `cd apps/mobile && npx eas init` to set a real
  `projectId` (currently missing).
- ☐ Replace placeholder art in `apps/mobile/assets/*`.
- ☐ `eas build` for iOS + Android.
- ☐ **On-device test** (push does NOT work in Expo Go): login, submit case,
  realtime chat (text/image/file/voice/video), document upload, push receipt +
  deep-link tap, Arabic/RTL toggle.
- ☐ Set `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` as EAS env.
- ☐ Submit to App Store / Play Store.

---

## 7. Non-code sign-offs 🌐
- ☐ **Arabic clinical review** — a clinician reviews medical Arabic in
  `messages/ar.json` + `apps/mobile/lib/locales.ts`. Strings wired; content not
  signed off.
- ☐ Client formally accepts the **stack deviation** (Next.js + Supabase vs the
  TVCD-proposed .NET / MS-SQL).
- ☐ Confirm fee copy: 100 AED/yr subscription, 20% of HCO bill.
- ☐ Privacy Policy + Terms current and linked (consent gate exists in app).

---

## 8. Smoke test after first deploy ⚡
- ☐ `/register` a test patient → no "Failed to fetch" (env vars correct).
- ☐ Log in → patient dashboard loads.
- ☐ Submit a case → appears for the patient and in `/admin`.
- ☐ Open case chat on web + mobile → realtime message delivers; attachment opens
  (signed URL works on private bucket).
- ☐ Confirm the in-app notification arrives (and WhatsApp/push if configured).
- ☐ Log in as each role (admin, caregiver, nurse, case-manager, charity,
  insurance) → portal loads.
- ☐ Try to escalate: as a patient, attempt `update({role:'admin'})` → must be
  rejected (confirms `security-hardening-migration.sql` ran).

---

## Go / No-Go

**Soft / staging launch (web):** ready after **§0, §1, §3, §8** (branch, migrations,
env, smoke test). This gives a working, secured web app.

**Full public launch:** also requires **§2 (BAA + auth limits), §5 (WhatsApp),
§6 (mobile), §7 (Arabic + client sign-offs)**, and §3 WAF.

The ⚡ items are the true "won't work without it" blockers; the 🌐 items gate a
public production launch but not an internal/staging deploy.
