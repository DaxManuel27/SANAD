# SANAD — Design ↔ Codebase Parity Audit

**Date:** 2026-06-14
**Sources compared:**
- `250311 - SANAD Patient Advise System - Eng V 25.02.pdf` (TVCD technical proposal, 11 pp)
- `SANADEE 25.pdf` (SANADEE 25 business/operations deck, 31 pp)
- Current codebase on branch `main`

**Goal:** Establish a 1:1 mapping between the two design documents and the code — list everything that is in a document but not in the code, and everything in the code but not in a document, then drive both to parity.

> **Headline finding:** The codebase is materially *ahead* of `CLAUDE.md`. Nearly every item that `CLAUDE.md` lists as a "🔲 TODO / remaining phase" is in fact already implemented (ICD-11 categorization, WhatsApp transport, voice/video chat, Arabic + RTL, SLA, external committee, feedback/reopen, sponsor types, international flag, print/share/support widgets, mobile app screens). `CLAUDE.md` is stale and should be reconciled separately. This audit is against the **actual code**, not `CLAUDE.md`.

---

## Verification snapshot (what is actually built)

| Design feature | Evidence in code | Status |
|---|---|---|
| Patient registration / profile / document upload | `PatientRegistration.tsx`, `documents` table, `app/api/documents/upload` | ✅ |
| Case creation + ICD‑11 categorization + Cold/ER flag | `CaseCreation.tsx` uses `ICD11_CATEGORIES`; `cases.icd_category`, `case_category CHECK ('cold','er')` | ✅ |
| Case review by SANAD (internal + external committee) | `CaseReviewPanel.tsx`, `external_reviewers` table (phase‑c7) | ✅ |
| Additional test / radiology requests | `case_reviews.review_type='test_request'` | ✅ |
| SANAD doctor direct medical advice (TVCD "Medical Consultation") | `CaseReviewPanel.tsx:247` advice-only path → patient notice on `cases/[id]` | ✅ |
| Referral to caregivers (local) + international | `providers.is_international`, `InternationalToggle.tsx`, referral UI in `CaseReviewPanel` | ✅ |
| Charity support — Charity→HCO **and** HCO→Charity | `charity_support`, `CharityActions.tsx`, `admin/cases/new/HcoReferralForm.tsx` | ✅ |
| Sponsor types (charity / corporate_sponsor / government) | `charity_support.sponsor_type CHECK(...)` (phase‑remaining) | ✅ |
| Insurance pillar (enroll, decisions, financials, agreement) | `InsurancePortal.tsx`, `app/api/insurance/*`, self‑registration page | ✅ |
| Case Manager portal + call scheduling + SLA timers | `CaseManagerPortal.tsx`, `case_sla_events`, `follow_ups` | ✅ |
| Nurse portal + prescriptions + labs + abnormal escalation | `NursePortal.tsx`, `app/api/labs/mark-abnormal`, `lab_schedules` | ✅ |
| BUPA chronic cycle (repeat Rx, home delivery, reminders) | `prescriptions`, `prescription_deliveries`, `app/api/cron/reminders` | ✅ |
| WhatsApp + email + in‑app notifications | `libs/whatsapp.ts` (Meta Cloud API, env‑gated), `libs/notify.ts` fan‑out | ✅ |
| Chat with images / documents / **voice / video** | `CaseChat.tsx` (`MediaRecorder`, audio/video render) | ✅ |
| Feedback + case re‑open | `case_feedback`, `cases/[id]/feedback`, `cases/[id]/reopen` | ✅ |
| Multilingual EN/AR + RTL | `app/layout.tsx` (`dir=rtl`, `NextIntlClientProvider`), `messages/ar.json`, `SiteHeader` toggle | ✅ |
| Print / Share / Online support | `PrintButton`, `ShareButton`, `SupportWidget` (wired in layout + case page) | ✅ |
| Email intake channel | `app/api/intake/email`, `admin/intake` | ✅ |
| Mobile app (patient flows) | `apps/mobile/*` (auth, dashboard, case, new case, chat, docs, meds, profile) | ✅ |
| Reports / analytics (admin, charity, caregiver, insurer) | `app/admin/reports`, `ReportsCharts.tsx` | ✅ |

---

## Part A — In the design documents but NOT (or only partially) in the code

| # | Item | Source | State in code | Severity |
|---|---|---|---|---|
| A1 | **Call centre / toll‑free intake channel** — "Platform / Toll free number / Email" + "call centre 6 days/week, 8 hrs/day". Requires an `agent` role and case‑creation‑on‑behalf‑of‑patient. | SANADEE 25 ("How the platform works", "The How?") | **Missing.** Platform + email intake exist; no `agent` role, no call‑centre intake UI. (`grep agent/call_centre` → none.) | Medium — doc‑listed channel; marked future in CLAUDE.md H.1 |
| A2 | **Government‑covered TTT (Treatment Travel Abroad)** — distinct revenue source / funding route. | SANADEE 25 ("Key source of business") | **Partial.** `sponsor_type` enum includes `government`, and `providers.is_international` exists, but there is no TTT case type, no government partner role, no travel‑logistics workflow. | Medium |
| A3 | **Ambulatory / ER case routing** | SANADEE 25 ("Affordability… ER case → Ambulatory service/Future scope") | **Flag only (by design).** `case_category` supports `'er'`; routing workflow not built. Doc itself marks this *future scope*. | Low (doc defers) |
| A4 | **Multi‑country / global replication** ("Global service"; Stage 5 "Replicate the model outside UAE") | TVCD Key Features; SANADEE 25 Operation phases | **Not modeled** (single‑region). Doc defers to Stage 4/5. | Low (doc defers) |
| A5 | **Arabic medical‑terminology clinical review** | TVCD "Multilingual"; SANADEE Middle‑East market | AR strings exist and are wired, but medical terms need **human clinical sign‑off** before go‑live (process, not code). | Process |
| A6 | **Cross‑browser to IE8+** | TVCD "Cross Browser Compatibility" | Next.js 14 does not support IE. **Accepted deviation** — IE is EOL. | Doc obsolete |

## Part B — In the code but NOT in the design documents

| # | Item | Where | Assessment |
|---|---|---|---|
| B1 | **Patient self‑service appointment booking** — preferred date/time, in‑person/video/phone, provider preference. | `app/appointments`, `app/appointments/book`, `appointments` table, `ProgressTracking.tsx`, dashboards | **Extra.** Neither doc describes patient self‑booking. SANADEE is concierge‑driven (CM schedules calls, nurse contacts). → **Decide: remove, or re‑justify as an enhancement.** |
| B2 | `caregiver_earnings` table | `schema`/migrations | Supports caregiver financial report (TVCD). Reasonable — keep. |
| B3 | `message_threads` table | migrations | Supporting infra for chat. Keep. |
| B4 | Public **plans/pricing** page | `app/(public)/plans` | Reasonable surface for the 100 AED subscription. Keep. |
| B5 | `settings` / `account` pages | `app/settings`, `app/account` | Generic auth scaffolding. Keep. |

> **Already reconciled / clean:** Stripe checkout (out of scope) — no Stripe code, no env key. AI chat / OpenAI (beyond scope) — fully removed (`grep openai/AISanad` → none). Both were prior concerns and are now absent.

## Part C — Known accepted stack deviation (both list, neither matches)

The TVCD proposal specifies a **Microsoft stack** (Windows / IIS / MS‑SQL / C# / ASP.NET Core). The implementation is **Next.js 14 + TypeScript + Supabase/PostgreSQL + Tailwind**. This is a deliberate, client‑accepted deviation. Not a code change — flagged for the record so it is not mistaken for a gap.

---

## Part D — Path to 1:1

**To add (design → code):** A1 call‑centre/agent intake, A2 government‑TTT funding route. (A3/A4 are doc‑deferred future scope; A5 is a clinical review process; A6 is obsolete.)

**To remove or re‑justify (code → design):** B1 appointment‑booking system — either delete it or get explicit client sign‑off to keep it as an enhancement.

**Documentation hygiene:** Reconcile `CLAUDE.md` (its "remaining phases" list is stale — most are done).

See the accompanying implementation plan for sequencing.

---

## Part E — Resolution (implemented 2026-06-14)

Migration: `supabase/phase10-migration.sql` (run after `phase9`).

- **B1 — Appointment booking → REMOVED.** Deleted `app/appointments/*` and the mobile Appointments tab/screen; stripped all appointment props, queries, cards and tabs from `PatientDashboard`, `CaregiverPortal`, `ProgressTracking`, the dashboard server/client, the case detail pages (web + mobile) and settings; dropped the `appointments` table, its policies/indexes/trigger and `activity_log.related_appointment_id`. Freed dashboard surfaces now show medication/lab-care widgets. i18n keys updated in `en.json`/`ar.json`.
- **A1 — Call-centre / agent intake → IMPLEMENTED.** Added `agent` role (`profiles` CHECK + `RoleSwitcher`), `cases.intake_channel` (`platform`/`email`/`call_centre`), agent console at `/agent` (`app/agent/*`), `POST /api/agent/create-case` (creates/links patient + logs case on behalf), dashboard + middleware routing, and an Intake-Channels breakdown in `/admin/reports`.
- **A2 — Government TTT → IMPLEMENTED.** Added `cases.is_travel_abroad`, `treatment_country`, `ttt_status`; made `charity_support.charity_id` nullable for non-charity sponsors; TTT panel in `CaseReviewPanel` + `POST /api/cases/[id]/ttt` (sets case fields, records `sponsor_type='government'`, notifies patient); patient-facing TTT banner on the case page; sponsor-type + TTT breakdown in `/admin/reports`.
- **A3 (ER/ambulatory), A4 (multi-country):** remain doc-deferred future scope — no change.
- **A5:** Arabic clinical-terminology review remains a pre-launch process step.
- **A6 / Part C:** IE8 support obsolete; Next.js + Supabase stack is the accepted deviation from the proposed Microsoft stack.

Result: the code now matches both design documents in both directions, except the explicitly doc-deferred future-scope items (A3, A4) and the accepted stack deviation (Part C).
