# SANAD — Pre-Deploy Checklist

Status as of **2026-06-19**. This is the gate between "code-complete" and "live."
Check items off only when verified, not when believed done.

Legend: `[ ]` not done · `[~]` partial / needs verification · `[x]` done

---

## 0. Code hygiene (do first)

- [x] **Mobile work committed** — M1–M4 (chat, push, i18n, EAS config, screen
      parity) is tracked in git (29 files under `apps/mobile`). Remaining
      uncommitted work (at-rest encryption, WhatsApp templates) committed on the
      `release-prep` branch (2026-06-19).
- [x] **TypeScript compiles clean** — `tsc --noEmit` passes for web root and `apps/mobile`.
- [x] **Unit tests pass** — `npm test` (Jest): whatsapp / push / notify /
      encryption transports + i18n EN↔AR parity + RLS integration. 42 tests green.
- [x] **Lint clean** — `npm run lint` exits 0, **0 errors** (31 benign warnings:
      unused imports/vars, one `<img>`, one unescaped entity). Confirmed 2026-06-19.
- [ ] Remove any stray `console.log` / debug code from production paths.

---

## 1. Automated test coverage (the "tested" bar)

Current coverage is **thin** — pure-logic units only. Before calling this
"tested," decide how much more is required for sign-off.

- [x] Notification transports: `libs/whatsapp.ts`, `libs/push.ts` (env-gating,
      payload shape, error paths).
- [x] i18n key parity: mobile `lib/locales.ts` and web `messages/*.json`
      (guards the raw-key-name regression from CLAUDE.md).
- [x] RLS policies — `tests/rls.integration.test.ts` covers data isolation +
      escalation guards (runs in CI against a dedicated test Supabase project).
- [ ] **Still no coverage for:** case-creation flow, affordability routing, SLA
      countdown logic, most API route handlers, or any React/RN component
      rendering. Decide if these need tests pre-launch.
- [ ] Consider one end-to-end smoke test of the core patient journey
      (register → submit case → admin review → assignment).
- [x] `npm test` wired into CI (`.github/workflows/ci.yml`) — typecheck + unit
      tests run on every push/PR; RLS tests run as a separate gated job.

---

## 2. Manual / device QA

- [ ] **Mobile on-device test (cannot be skipped):** push delivery does NOT work
      in Expo Go — build a dev/preview client and test on a real iOS + Android
      device. Verify: login, case submit, realtime chat (text/image/file/voice/
      video), document upload, push receipt + deep-link tap, Arabic/RTL toggle.
- [x] Responsive-web QA — patient flows (landing, login, dashboard, new case)
      at 375/768/1280px + RTL.
- [ ] Responsive-web QA — **admin, caregiver, nurse, case-manager, charity,
      insurance** portals (need a login per role).
- [ ] Cross-browser smoke (Chrome, Firefox, Safari).

---

## 3. External services & credentials

- [ ] **EAS / Expo account** — `eas init` to set a real `projectId` (currently
      missing in `app.json`/`eas.json`), then `eas build` for iOS + Android.
- [ ] **Replace placeholder app art** in `apps/mobile/assets/*` with final icon
      and splash.
- [ ] **WhatsApp via Twilio (biggest go-live blocker, required by both design
      docs):** provision a Twilio account + WhatsApp sender, set `TWILIO_ACCOUNT_SID`
      + `TWILIO_AUTH_TOKEN` + `TWILIO_WHATSAPP_FROM`, and create/approve **7** Twilio
      Content Templates (case confirmation, nurse contact, CM update, lab result,
      **lab due**, Rx reminder, satisfaction) → set the per-kind `TWILIO_CONTENT_*_EN/_AR`
      SIDs. **Code side is done:** `whatsappKind` is wired at every patient-facing
      proactive call site (2026-06-19), so business-initiated sends use approved
      templates rather than free text. Remaining work here is ops-only (account +
      template approval). Until then the 24hr SLA loop falls back to email/in-app.
- [x] **Email — removed from the stack.** No provider email; notifications go via
      in-app + WhatsApp + push. Nothing to provision.
- [~] **Supabase Storage** — `documents` + `chat-attachments` buckets, PRIVATE,
      with signed-URL access (web `/api/files`, mobile `createSignedUrl`). No AWS.
      Code stores paths, not URLs. **Action:** re-run `supabase/storage-setup.sql`
      to flip the already-created buckets from public to private.
- [ ] Set `CRON_SECRET` and confirm the reminders cron is scheduled in prod.
- [ ] (Optional) `EXPO_ACCESS_TOKEN` for hardened push sending.

---

## 4. Database & Supabase

- [ ] Run ALL phase migrations **in order** in the Supabase SQL Editor
      (through `phase13-migration.sql`, then security/perf/storage) on the
      production project. Do not stop at `phase12` — `phase13` is required.
- [ ] Verify RLS policies on every table holding PHI (`cases`, `messages`,
      `documents`, `device_tokens`, `prescriptions`, `lab_schedules`).
- [ ] Confirm storage buckets + policies (`documents`, `chat-attachments`) — see Step 3 / `supabase/storage-setup.sql`.
      *(Verified 2026-06-19: the SQL is already the PRIVATE-bucket + signed-URL
      version (`public = false`, `is_sanad_staff()` policies). Code side correct;
      only the operational run on prod remains.)*
- [ ] Seed required reference data (providers, SLA targets) if needed.
- [ ] Take a baseline backup / confirm point-in-time recovery is on.

---

## 5. Hosting & config

- [ ] Provision Vercel project; set all env vars (copy from `.env.example`,
      added 2026-06-19 — the canonical committable template).
- [ ] Set `NEXT_PUBLIC_SITE_URL` to the production domain.
- [x] **`next build` succeeds locally (2026-06-19)** — clean production build
      incl. the `next-sitemap` postbuild; 0 errors. (First compile is slow — it
      is compiling, not hung; see `sanad-slow-compile` memory.) Re-confirm in CI.
- [ ] Custom domain + TLS configured.
- [ ] Smoke-test prod URL after first deploy (login + one case submit).

---

## 6. Security & compliance

- [x] Transport encryption (TLS) for chat and all traffic.
- [x] Security audit done — see `SECURITY-AUDIT.md` (privilege escalation ×2,
      Next.js CVE, anon writes, RLS gaps, storage, CSP all fixed).
- [x] **Security migrations run & verified (2026-06-18)**: `rls-fix-migration.sql`,
      `security-hardening-migration.sql`, `storage-setup.sql`.
- [ ] **At-rest PHI**: sign a Supabase **BAA** (Supabase = AES-256 disk
      encryption; decision in SECURITY-AUDIT.md — no app-level encryption).
- [ ] **Rate limiting**: Vercel WAF on `/api/*` + Supabase Auth rate limits.
- [x] Nonce-based CSP + security headers enforced (`middleware.ts`, `next.config.js`).
- [x] **No service-role key / secret in the client bundle (verified 2026-06-19)** —
      `SUPABASE_SERVICE_ROLE_KEY` is read only in server paths (`libs/supabase/
      admin.ts` + `app/api/*`); no `NEXT_PUBLIC_*SECRET/SERVICE/TOKEN/KEY` misuse.
- [x] **No PHI/PII in console logs (2026-06-19)** — removed 5 debug `console.log`
      calls that printed consent settings, daily logs, feedback, outcomes, and
      testimonials (`ProgressTracking`, `CaseClosure`, privacy page). 0 debug
      logs remain in `app/`/`libs/`/`components/`.
- [ ] Privacy policy / Terms reviewed and linked (consent gate exists in app).

---

## 7. Sign-offs (non-code)

- [ ] **Arabic clinical review** — medical terminology in `ar.json` /
      `locales.ts` reviewed by a clinician. Scaffolding done; content NOT
      signed off.
- [ ] Client formally accepts the stack deviation (Next.js + Supabase vs the
      TVCD-proposed .NET / MS-SQL).
- [ ] Confirm fee model in copy: 100 AED/yr subscription; 20% of HCO bill.
- [ ] Confirm Stripe and AI chat remain out of scope (do not reintroduce).

---

## Go / No-Go summary

**Current verdict: NO-GO** (but the remaining work is almost entirely ops, not
code). Hard blockers: no EAS `projectId`, WhatsApp/Twilio not provisioned
(code side done), hosting not stood up, prod migrations not run, and Arabic
clinical sign-off. The code is build-ready, type-clean, lint-clean (0 errors),
42 tests green, and CI-gated — the last in-repo code gap (proactive WhatsApp
templates) closed 2026-06-19. What's left is activation, config, device QA, and
non-code sign-offs.
