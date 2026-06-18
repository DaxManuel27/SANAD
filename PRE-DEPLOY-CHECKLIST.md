# SANAD — Pre-Deploy Checklist

Status as of **2026-06-17**. This is the gate between "code-complete" and "live."
Check items off only when verified, not when believed done.

Legend: `[ ]` not done · `[~]` partial / needs verification · `[x]` done

---

## 0. Code hygiene (do first)

- [ ] **Commit the mobile work.** All M1–M4 mobile work (chat, push, i18n, EAS
      config, screen parity) is currently uncommitted in the working tree. Commit
      before anything else so it is not at risk.
- [x] **TypeScript compiles clean** — `tsc --noEmit` passes for web root and `apps/mobile`.
- [x] **Unit tests pass** — `npm test` (Jest): whatsapp / push transports + i18n
      EN↔AR parity. 15 tests green.
- [ ] **Lint clean** — run `npm run lint` and resolve errors.
- [ ] Remove any stray `console.log` / debug code from production paths.

---

## 1. Automated test coverage (the "tested" bar)

Current coverage is **thin** — pure-logic units only. Before calling this
"tested," decide how much more is required for sign-off.

- [x] Notification transports: `libs/whatsapp.ts`, `libs/push.ts` (env-gating,
      payload shape, error paths).
- [x] i18n key parity: mobile `lib/locales.ts` and web `messages/*.json`
      (guards the raw-key-name regression from CLAUDE.md).
- [ ] **No coverage for:** case-creation flow, affordability routing, SLA
      countdown logic, API route handlers, RLS policies, or any React/RN
      component rendering. Decide if these need tests pre-launch.
- [ ] Consider one end-to-end smoke test of the core patient journey
      (register → submit case → admin review → assignment).
- [ ] Wire `npm test` into CI so regressions are caught on every push.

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
- [ ] **WhatsApp Business API (biggest go-live blocker, required by both design
      docs):** provision account, set `WHATSAPP_API_KEY` +
      `WHATSAPP_PHONE_NUMBER_ID`, and register/approve Meta message templates
      (case confirmation, nurse contact, CM update, lab result, Rx reminder).
      Until then the 24hr SLA loop falls back to email/in-app only.
- [ ] **Resend** — verify sending domain + `RESEND_API_KEY` in prod.
- [~] **Supabase Storage** — `documents` + `chat-attachments` buckets, PRIVATE,
      with signed-URL access (web `/api/files`, mobile `createSignedUrl`). No AWS.
      Code stores paths, not URLs. **Action:** re-run `supabase/storage-setup.sql`
      to flip the already-created buckets from public to private.
- [ ] Set `CRON_SECRET` and confirm the reminders cron is scheduled in prod.
- [ ] (Optional) `EXPO_ACCESS_TOKEN` for hardened push sending.

---

## 4. Database & Supabase

- [ ] Run ALL phase migrations **in order** in the Supabase SQL Editor
      (through `phase12-migration.sql`) on the production project.
- [ ] Verify RLS policies on every table holding PHI (`cases`, `messages`,
      `documents`, `device_tokens`, `prescriptions`, `lab_schedules`).
- [ ] Confirm storage buckets + policies (`documents`, `chat-attachments`) — see Step 3 / `supabase/storage-setup.sql`.
- [ ] Seed required reference data (providers, SLA targets) if needed.
- [ ] Take a baseline backup / confirm point-in-time recovery is on.

---

## 5. Hosting & config

- [ ] Provision Vercel project; set all env vars from `CLAUDE.md` env section.
- [ ] Set `NEXT_PUBLIC_SITE_URL` to the production domain.
- [ ] `next build` succeeds in CI (note: first compile is pathologically slow —
      it is compiling, not hung; see `sanad-slow-compile` memory).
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
- [ ] Confirm no service-role key or secret is exposed to the client bundle.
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

**Current verdict: NO-GO.** Hard blockers: uncommitted mobile work, no EAS
`projectId`, WhatsApp not provisioned, hosting not stood up, migrations not run
on prod, Arabic clinical sign-off, and minimal automated test coverage. The code
is build-ready and type-clean — the remaining work is mostly activation, config,
device QA, and sign-offs rather than code.
