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
- ☐ In the SQL Editor, run **all** migrations **in order**:
  `schema.sql` → `phase1..6,8,9,10,12` → `phase-c7` → `phase-remaining`
  → **`storage-setup.sql`** (private buckets) → **`rls-fix-migration.sql`**
  → **`security-hardening-migration.sql`**.
  > The last three are the security fixes — **the privilege-escalation holes stay
  > open until `security-hardening-migration.sql` runs.**
- ☐ Verify RLS is ON for every PHI table:
  ```sql
  select tablename, rowsecurity from pg_tables where schemaname='public'
   and tablename in ('cases','messages','documents','device_tokens',
   'prescriptions','lab_schedules','case_feedback','prescription_deliveries',
   'charity_preferences','external_reviewers') order by tablename;
  ```
  All should show `rowsecurity = true`.
- ☐ Confirm the `documents` + `chat-attachments` buckets exist and are **private**:
  ```sql
  select id, public from storage.buckets;
  ```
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
  RESEND_API_KEY=<resend key>
  CRON_SECRET=<long random string>
  NEXT_PUBLIC_SITE_URL=https://<production-domain>
  # WhatsApp (optional until activated — see §5):
  WHATSAPP_API_KEY=
  WHATSAPP_PHONE_NUMBER_ID=
  ```
  > `NEXT_PUBLIC_*` are inlined at **build time** — after setting them you must
  > **redeploy** (this was the cause of the earlier "Failed to fetch" on signup).
- ☐ Configure the custom domain + TLS.
- ☐ **Firewall/WAF:** add rate-limit rules on `/api/*` (esp. `/api/intake/email`,
  `/api/support`, `/api/insurance/register`, `/api/cases/notify-submission`). 🌐
- ☐ Confirm the two cron jobs are scheduled (`vercel.json`: `/api/cron/reminders`,
  `/api/follow-ups/send`) and that they send the `CRON_SECRET` bearer.

---

## 4. Email (Resend) ⚡
- ☐ Verify the sending domain in Resend.
- ☐ Set `RESEND_API_KEY` (§3). From-addresses are in `config.ts` (`noreply@`,
  `support@sanad.health`) — confirm they match the verified domain.

---

## 5. WhatsApp activation 🌐 (needs code change + Meta approval — start early)
See `docs/whatsapp-activation.md` for detail. Order:
- ☐ Create a Meta **Business Manager** + **WhatsApp Business Account**; add &
  verify a phone number → **Phone Number ID**.
- ☐ Create a **System User** → **permanent access token** (not the 24h temp token).
- ☐ Complete **Meta Business Verification** (takes days).
- ☐ Submit & get approval for **message templates** (case-submission, nurse
  24hr, CM contact/guidance, lab result/abnormal, repeat-Rx, satisfaction).
  *Approval latency is the long pole — start first.*
- ☐ **Code change (engineering):** `libs/whatsapp.ts` currently sends free-form
  `type:"text"` (only valid in the 24h reply window). Proactive SLA messages
  require `type:"template"` + a template registry. This must be built before the
  notifications work.
- ☐ Capture WhatsApp **opt-in** in the registration consent.
- ☐ Set `WHATSAPP_API_KEY` + `WHATSAPP_PHONE_NUMBER_ID` (§3), redeploy.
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
- ☐ Confirm email notification arrives (Resend).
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
