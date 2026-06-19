# SANAD — Deployment To-Do (Owner Actions)

Everything **you** need to do to take SANAD live, in order. This is the human
action list — accounts, credentials, sign-offs, and the commands to run.
For the verification gate (what's already done vs not), see
`PRE-DEPLOY-CHECKLIST.md`.

Last updated: **2026-06-19**

---

## How to read this
- **Owner** = who has to do it (you, a clinician, the client).
- **Blocker?** = must be done before go-live (vs. nice-to-have).
- Do the sections roughly top to bottom; Step 1 is required before most others.

---

## STEP 1 — Lock in the code (do this first)
**Owner: you · ~15 min · Blocker: yes**

- [x] Mobile work (chat, push, i18n, EAS config, screens) is committed — tracked
      in git under `apps/mobile`. Remaining uncommitted work (at-rest encryption,
      WhatsApp template wiring, charity endorse-case) committed on `release-prep`
      (2026-06-19).
- [ ] Run the gates locally and confirm green:
  ```bash
  npm test            # Jest unit tests
  npm run lint        # fix anything that errors
  npx tsc --noEmit    # type check
  ```

---

## STEP 2 — Stand up Supabase (production)
**Owner: you · ~1 hr · Blocker: yes**

- [ ] Create the production Supabase project.
- [ ] In the SQL Editor, run **every** migration **in order**, up to and
      including `supabase/phase13-migration.sql` (then the security + perf +
      storage migrations). Do **not** stop at `phase12` — `phase13` (co-pay
      split in `case_financials`) is required.
- [ ] Verify Row Level Security is ON for all PHI tables: `cases`, `messages`,
      `documents`, `device_tokens`, `prescriptions`, `lab_schedules`.
- [ ] Create storage buckets used by the app (e.g. `chat-attachments`,
      documents) and confirm their access policies.
- [ ] Turn on point-in-time recovery / take a baseline backup.
- [ ] Copy the project URL, anon key, and service-role key for Step 5.

---

## STEP 3 — Provision external services & credentials
**Owner: you · ~half day (WhatsApp template approval can take days) · Blocker: yes**

### 3a. WhatsApp Business API — *the single biggest blocker*
Required by both design docs (24hr SLA text). Until done, those notifications
silently fall back to email/in-app only.
- [ ] Create a Twilio account + WhatsApp sender (sandbox for testing, approved sender for prod).
- [ ] Obtain `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_WHATSAPP_FROM`.
- [ ] Create + get approval for Twilio Content Templates (case confirmation, nurse contact,
      CM update, lab result, Rx reminder, satisfaction) and set the per-kind `TWILIO_CONTENT_*_EN/_AR` SIDs.
      *(Template approval is not instant — start this early.)*

### 3b. Email
- Removed from the stack. The app sends no provider email — notifications go
  via in-app + WhatsApp + push. Nothing to provision here.

### 3c. Storage (Supabase Storage — no AWS needed)
File uploads use Supabase Storage, not S3/CloudFront. No AWS account is required.
Buckets are **private**; files are PHI and served only via signed URLs (web →
`/api/files`, mobile → `createSignedUrl`). Code stores object paths, not URLs.
- [ ] **Re-run `supabase/storage-setup.sql`** on each project (dev + prod). The
      earlier run created PUBLIC buckets; this re-run flips them to private and
      replaces the policies (also fixes the chat-upload policy). Idempotent.
- [ ] Any files uploaded BEFORE this change stored a full public URL and will not
      open once buckets are private — re-upload them (pre-launch test data only).

### 3d. Cron
- [ ] Generate a `CRON_SECRET` and confirm the reminders cron is scheduled in prod.

---

## STEP 4 — Mobile app build (EAS)
**Owner: you · ~half day + store review time · Blocker: yes (for mobile launch)**

- [ ] Create an Expo/EAS account.
- [ ] Initialize the project to set a real `projectId` (currently missing):
  ```bash
  cd apps/mobile
  npx eas init
  ```
- [ ] Replace placeholder art in `apps/mobile/assets/*` with final icon + splash.
- [ ] Build for both platforms:
  ```bash
  npx eas build --platform ios
  npx eas build --platform android
  ```
- [ ] **On-device test (cannot be skipped — push does NOT work in Expo Go):**
      install the build on a real iOS and Android device and verify:
  - [ ] login / register
  - [ ] submit a case
  - [ ] realtime chat: text, image, file, voice, video
  - [ ] document upload (camera + file)
  - [ ] push notification received + deep-link tap opens the right case
  - [ ] Arabic / RTL toggle
- [ ] Submit to App Store / Play Store (allow time for store review).

---

## STEP 5 — Deploy the web app (Vercel)
**Owner: you · ~1–2 hr · Blocker: yes**

- [ ] Create the Vercel project from this repo.
- [ ] Set all environment variables (from the env section in `CLAUDE.md`):
  ```env
  NEXT_PUBLIC_SUPABASE_URL=
  NEXT_PUBLIC_SUPABASE_ANON_KEY=
  SUPABASE_SERVICE_ROLE_KEY=
  CRON_SECRET=
  TWILIO_ACCOUNT_SID=
  TWILIO_AUTH_TOKEN=
  TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
  # Per-kind Content SIDs: TWILIO_CONTENT_<KIND>_EN/_AR — see docs/whatsapp-activation.md
  NEXT_PUBLIC_SITE_URL=https://<your-production-domain>
  # (No AWS vars — file storage uses Supabase Storage buckets, see Step 3c)
  ```
- [ ] Configure the custom domain + TLS.
- [ ] Trigger the first deploy. *(First build is very slow — it is compiling,
      not hung.)*
- [ ] Smoke-test the live URL: log in and submit one case end to end.

---

## STEP 6 — QA the portals you haven't checked yet
**Owner: you · ~half day · Blocker: recommended**

- [ ] Create one test login per role: admin, caregiver, nurse, case-manager,
      charity, insurance.
- [ ] Responsive check each portal at 375 / 768 / 1280px and in RTL.
      (Patient flows are already done.)
- [ ] Cross-browser smoke: Chrome, Firefox, Safari.

---

## STEP 7 — Non-code sign-offs
**Owner: clinician + client · timeline varies · Blocker: yes**

- [ ] **Arabic clinical review** — a clinician reviews the medical Arabic in
      `messages/ar.json` and `apps/mobile/lib/locales.ts`. The translation
      scaffolding is done; the content is NOT signed off.
- [ ] Client formally accepts the stack change (Next.js + Supabase instead of
      the originally-proposed .NET / MS-SQL).
- [ ] Client confirms fee copy: 100 AED/yr subscription, 20% of the HCO bill.
- [ ] Confirm Stripe and in-app AI chat stay out of scope (do not reintroduce).

---

## STEP 8 — Security & compliance (see SECURITY-AUDIT.md)
**Owner: you + client · Blocker: before launch**

- [x] **Security migrations run & verified (2026-06-18)** — Supabase (order):
      `rls-fix-migration.sql`, `security-hardening-migration.sql`,
      `storage-setup.sql`. These close the privilege-escalation + RLS holes.
- [ ] **Sign a Supabase BAA** (paid plan). This + Supabase AES-256 disk
      encryption is our at-rest PHI posture (decision recorded in
      SECURITY-AUDIT.md; app-level column encryption intentionally not done).
- [ ] **Rate limiting:** add Vercel WAF rules on `/api/*` and tune Supabase
      Auth → Rate Limits (sign-up/sign-in). Record thresholds in SECURITY-AUDIT.md.
- [ ] Confirm no secret/service-role key leaks into the client bundle.
- [ ] Confirm Privacy Policy and Terms are current and linked.

---

## Quick blocker summary (the must-dos)
1. Supabase prod + migrations **through phase13** (Step 2)
2. WhatsApp account + approved templates (Step 3a) ← start earliest (multi-day approval)
3. EAS projectId + build + on-device push test (Step 4)
4. Vercel deploy with all env vars (Step 5)
5. Arabic clinical sign-off + client stack acceptance (Step 7)

> Code side is done: feature-complete vs both design docs, type-/lint-clean,
> 42 tests green, CI-gated, all work committed. Remaining items above are ops
> (accounts, hosting, device QA) and non-code sign-offs.
