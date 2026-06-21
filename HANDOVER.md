# SANAD — Handover Index

Single entry point for taking SANAD live. **Deployment model: customer
self-hosts.** We hand over this repo + the Supabase project + the Twilio/WhatsApp
profile; the customer runs the production deploy (web + mobile). This file is the
map — each step links to the doc that already covers it in detail.

Last updated: 2026-06-20.

---

## State at handover
- **Code:** feature-complete vs both design docs; TypeScript/lint/test clean,
  CI-gated. The real code is on **`release-prep`** (merged to `main` at handover).
  `origin/main` was previously an older restored state — **build the merged
  `main`**, not the old one (see `docs/PRE-DEPLOY-SETUP.md` §0).
- **Capacity:** load-tested with k6 — 0% errors at 60 concurrent VUs, reads p95
  153ms / writes p95 132ms. Free-tier hard ceiling is ~200 concurrent Realtime
  connections (see `loadtest/README.md`).
- **Not yet done:** production hosting, mobile store builds, WhatsApp template
  approval, and two non-code sign-offs (below).

## ⚠️ Read first — migration gap
`docs/PRE-DEPLOY-SETUP.md` records migrations applied through `phase12` +
`phase-c7` + `phase-remaining` + storage/rls-fix/security-hardening on the
existing project. The later migrations **`phase13`, `phase14`, `rls-recursion-fix`,
`perf-indexes` may NOT be applied** on that project. Run any missing ones in order
before go-live — `phase14` (`support_tickets`) is required by the admin Support
Tickets page and the online-support form, and `phase13` (co-pay split) by the
financials. Full canonical order is in `CLAUDE.md` → "Running the App".

---

## Steps (each links to the authoritative doc)

| # | Step | Owner | Doc |
|---|------|-------|-----|
| 1 | Confirm `main` = merged `release-prep`; point Vercel at it | customer | `docs/PRE-DEPLOY-SETUP.md` §0 |
| 2 | Supabase: take ownership, run **remaining** migrations in order, re-run `storage-setup.sql` (private buckets), verify RLS, enable PITR, sign **BAA** | customer | `docs/PRE-DEPLOY-SETUP.md` §1, `CLAUDE.md` migration order |
| 3 | Vercel: create project, set env from `.env.example`, domain + TLS, schedule reminders cron | customer | `DEPLOYMENT-TODO.md` Step 5 |
| 4 | WhatsApp/Twilio: create + approve 7×2 Content Templates, set `TWILIO_CONTENT_*` SIDs, redeploy | customer | `docs/whatsapp-activation.md` + **`docs/whatsapp-templates-copy.md`** (message bodies) |
| 5 | Mobile (EAS): `eas init` (sets missing `projectId`), register `health.sanad.app` id, replace `apps/mobile/assets/*`, build iOS+Android, **on-device push test**, set `EXPO_PUBLIC_API_URL`, submit to stores | customer | `DEPLOYMENT-TODO.md` Step 4 |
| 6 | Security: Vercel WAF rate limits on `/api/*`, Supabase Auth rate limits | customer | `SECURITY-AUDIT.md`, `DEPLOYMENT-TODO.md` Step 8 |
| 7 | Verify against the gate | customer | `PRE-DEPLOY-CHECKLIST.md` |

## Critical path (start these first — external lead time)
1. **WhatsApp Content Template approval** — multi-day at Twilio. Needs the bodies
   in `docs/whatsapp-templates-copy.md` (Arabic pending clinical review).
2. **App Store / Play Store review** — required for the "web + mobile together"
   launch; can't start until the EAS build exists.
3. **Arabic clinical review** — external clinician.

## Non-code sign-offs (block go-live)
- **Arabic clinical review** — `messages/ar.json`, `apps/mobile/lib/locales.ts`,
  and the Arabic WhatsApp bodies in `docs/whatsapp-templates-copy.md`. Scaffolding
  is done; medical terminology is **not** signed off.
- **Client accepts the stack deviation** (Next.js + Supabase vs the TVCD-proposed
  .NET / MS-SQL) and confirms fee copy (100 AED/yr subscription, 20% of HCO bill).

## Secrets handover (out-of-band, never committed)
- Supabase project URL + anon key + service-role key.
- Twilio Account SID + Auth Token + WhatsApp sender + (after approval) the 14
  `TWILIO_CONTENT_*` SIDs.
- `CRON_SECRET` and `MESSAGE_ENCRYPTION_KEY` — generate fresh for prod.
- `.env.example` is the committed template listing every variable.

## Doc map
- `DEPLOYMENT-TODO.md` — owner action list (accounts, commands), in order.
- `PRE-DEPLOY-CHECKLIST.md` — the verification gate (done vs not).
- `docs/PRE-DEPLOY-SETUP.md` — Supabase/config setup runbook.
- `docs/whatsapp-activation.md` — Twilio activation + smoke test.
- `docs/whatsapp-templates-copy.md` — the EN/AR template bodies to submit.
- `docs/message-encryption.md` — at-rest PHI encryption posture + `MESSAGE_ENCRYPTION_KEY`.
- `SECURITY-AUDIT.md` — what was hardened; rate-limiting actions.
- `CLAUDE.md` — full project context + canonical migration order.
