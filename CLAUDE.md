# SANAD — Claude Code Context

This file is loaded automatically by Claude Code at the start of every session. It contains everything needed to continue development without re-reading design documents or re-deriving context.

---

## What SANAD Is

SANAD (also called SANADEE) is a **medical concierge platform** based in the UAE. It is NOT a healthcare provider — it acts as a guide (concierge) that navigates patients through the treatment journey by connecting them with the right caregivers, charities, and insurance companies.

> "SANADEE is a medical concierge body rather than a service provider, as a company we are inclined to find the best possible solutions for the patient and or caregiver rather than provide the medical service." — SANADEE 25 design doc

**SANAD acronym (from design doc):**
- S — Support
- A — Appropriate Care
- N — Noble treat
- A — Achieve excellence
- D — Definitive Diagnosis

**Three business pillars (both docs agree):**
1. **Individual subscribers** — patients/caregivers pay 100 AED/year; SANAD earns 20% of HCO bill
2. **Charity organizations** — charities use SANAD to route low-affordability patients to contracted HCOs at optimized cost (two flows: Charity→HCO and HCO→Charity)
3. **Insurance companies** — insurers use SANAD to reduce cost, manage chronic disease follow-up, and get referral advice (BUPA is the named first partner)

**Additional revenue sources (SANADEE 25 doc):**
- Government-covered Treatment Travel Abroad (TTT abroad)
- Corporate sponsors (third-party funders distinct from charity orgs)
- Local agreements with HCPs (individual healthcare practitioners)
- Local agreements with HCOs — both Private and Public sector

**Patient access channels (from SANADEE 25):**
1. Web/mobile platform (primary — in scope)
2. Toll-free phone number → call centre (6 days/week, 8 hrs/day) — **out of scope for current build; see Phase H**
3. Email

**Core workflow (both docs):**
Patient submits case → SANAD staff reviews internally → may escalate to external committee → may request additional tests/procedures → assigns to contracted caregiver (HCP/HCO) → tracks case to closure with feedback loop.

**Operational SLA targets (SANADEE 25 — must be enforced by the platform):**
- **24 hr** — system sends WhatsApp/text; nurse contacts patient after case submission
- **24–48 hr** — Case Manager first call to patient with all documents confirmed
- **72–96 hr** — Case Manager provides guidance and confirmed next steps (referral or local/international network)

**Case types (SANADEE 25):**
- **Cold Case** — elective/non-emergency; routes through standard SANADEE workflow
- **ER Case** — emergency/acute; ambulatory service — **explicitly marked future scope in SANADEE 25**

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14.1.4 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS + DaisyUI + shadcn/ui |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth |
| Payments | None in-app — fees are B2B/offline invoicing; amounts tracked in `case_financials` for reporting only |
| Notifications | In-app messages + WhatsApp (Twilio) + Expo push — no email provider |
| Storage | Supabase Storage (`documents` + `chat-attachments` buckets; see `supabase/storage-setup.sql`) |
| Animation | Framer Motion |

---

## Key Files

```
/app
  /(public)                    Marketing/landing pages
  /admin                       Admin portal (role: admin)
  /admin/cases/[id]            Case review panel
  /api/charity/create-patient  Charity registers patients
  /dashboard                   Role-based dashboard router
  /cases/new                   Patient case submission form

/components/sanad
  PatientDashboard.tsx
  CaregiverPortal.tsx
  CharityPortal.tsx
  CaseCreation.tsx
  CaseChat.tsx
  ProgressTracking.tsx
  CaseClosure.tsx

/supabase
  schema.sql                   Original schema
  phase1-migration.sql         Phase 1 DB changes

/docs
  phase1-implementation.md     Detailed Phase 1 notes

/libs/supabase
  client.ts                    Browser client
  server.ts                    Server-side client
  admin.ts                     Service role client (createAdminClient)

IMPLEMENTATION.md              Snapshot of what was implemented before Phase 1
```

---

## Database Schema (current state after all migrations)

### `profiles`
- `id`, `full_name`, `phone`, `avatar_url`
- `role`: `patient | caregiver | charity | admin | case_manager | nurse | insurance_company | agent`
- `registered_by_charity_id` — links patient to the charity that registered them
- `emirate`, `city_area`, `nationality`, `preferred_language`

### `cases`
- Core: `title`, `medical_condition`, `detailed_description`, `urgency_level`
- Status: `pending | under_review | external_review | active | completed | cancelled`
- Affordability: `payment_type`, `case_type`, `affordability_level`, `needs_charity_matching`
- Assignment: `assigned_doctor_id`, `assigned_doctor_name`
- Progress: `progress` (%), `next_step`
- ICD: `icd_category varchar`, `icd_code varchar`, `case_category` (`cold | er`)
- Intake: `intake_channel` (`platform | email | call_centre`), `referral_source`
- Government TTT: `is_travel_abroad bool`, `treatment_country varchar`, `ttt_status` (`none | proposed | approved | in_progress | completed`)
- Insurer: `insurer_decision`, `insurer_decision_notes`

### `case_reviews`
- `case_id`, `reviewer_id`, `review_type` (internal | external | test_request | assignment)
- `notes`, `requested_tests[]`, `outcome`
- Full audit trail of every admin action on a case

### `charity_support`
- `case_id`, `charity_id` (nullable for non-charity sponsors), `amount_aed`, `support_type`, `status`
- `sponsor_name varchar`, `sponsor_type` (`charity | corporate_sponsor | government`) — government rows back the TTT funding route

> **Removed (phase10):** the `appointments` table and patient self-service booking were deleted — not in either design document. SANAD is concierge-driven (the case manager schedules calls; the nurse contacts the patient).

### `messages`
- `user_id` (recipient), `from_user_id`, `from_name`
- `subject`, `content`, `is_read`, `is_urgent`
- `related_case_id`

### `activity_log`
- `user_id`, `activity_type`, `title`, `description`
- `related_case_id`

### `documents`
- `user_id`, `case_id`, `file_url`, `document_type`
- Supports: medical reports, diagnostic images, prescriptions (as specified in TVCD doc)

### `providers`
- Healthcare provider directory (doctor | hospital | clinic | lab | pharmacy)
- `specialties text[]`, `location_emirate`, `is_international boolean` added (Phase D.5) ✅

### `case_sla_events`
- Tracks SLA milestones per case; `target_hours`, `actual_completed_at` added (Phase C.4) ✅; CM portal shows live countdown

### `caregiver_profiles`
- Extended caregiver detail: specialty, license, languages, bio, fee, availability

### `insurance_agreements`
- Insurance company contract terms with SANAD

### `case_financials`
- Revenue tracking per case (subscription fees, 20% HCO service fees, sponsor fees)
- `payer_type` (`self | insurance | charity | co_pay`); `patient_paid_amount`, `charity_covered_amount` added (phase13) for the SANADEE "Partial co-pay" category — records the patient/charity split of the total bill (reporting only; SANAD fee stays 20% of total). Admin records it in the case-review Financials card.

### `prescriptions`
- Nurse-managed prescriptions per case/patient; `repeat_interval_days` (default 60), `next_due_date` added (Phase C.5) ✅
- See also `prescription_deliveries` (Phase C.6) — home delivery status tracking

### `lab_schedules`
- Nurse-managed lab test schedule per case; `is_abnormal`, `escalation_triggered_at` added (Phase C.1) ✅

### `case_feedback`, `external_reviewers`, `charity_preferences`, `prescription_deliveries`
- Added by `phase-c7` / `phase-remaining` migrations for Phases C.6/C.7, D.1, E.1.

### `device_tokens` (phase12)
- `user_id`, `expo_token` (unique), `platform`, `updated_at` — Expo push tokens per device for the mobile app. RLS: users manage their own; the server notify layer reads via service role. Replaces the single `expo_push_token` column (added phase5, dropped phase8).

---

## User Roles & Their Portals

| Role | Portal | Key Capabilities |
|---|---|---|
| `patient` | `/dashboard` | Submit cases, upload documents, track status, view messages, chat with SANAD |
| `caregiver` | `/dashboard` | View/manage assigned cases, message patients, manage profile, view financials, generate reports |
| `charity` | `/dashboard` | Browse cases, approve financial support, register patients, set preferences, generate fund reports |
| `admin` | `/admin` | Full case review workflow, assign caregivers, flag charity cases, manage users/providers, analytics |
| `case_manager` | `/case-manager` | Assigned cases, SLA timelines, schedule calls, provide guidance, close cases with feedback |
| `nurse` | `/nurse` | Initial patient contact, prescriptions, lab scheduling, abnormal result flagging, medication delivery |
| `insurance_company` | `/insurance-portal` | Member enrollment, case progress, insurer decisions, financial agreements |
| `agent` | `/agent` | Call-centre intake: log toll-free calls as cases on behalf of patients (`intake_channel='call_centre'`) |

---

## Implementation Status

**Overall completion: ~85% of in-scope functionality.** All 7 portals are built and database-driven. Phases 1–5 and the design-doc-driven Phases A–G are now substantially implemented in code. The remaining ~15% is mostly **activation/config and deployment** (WhatsApp credentials + templates, hosting, clinical Arabic review, responsive QA) plus the intentionally-deferred **Phase H** items.

> **Status legend:** ✅ done · ⚠️ built but needs config/credentials/review to go live · 🔲 not started / deferred.

### What changed since the "63%" snapshot
Migrations `phase6`–`phase10`, `phase-c7`, and `phase-remaining` plus the recent commits added: Arabic/RTL wiring, the full BUPA chronic-disease loop (abnormal-lab escalation, repeat Rx, home delivery, SLA targets, external committee), partner-portal maturity (insurer self-registration + decisions, charity preferences + fund reports, caregiver/charity CSV reports), feedback/reopen, the mobile app screens, voice/video chat, the multi-channel notify layer (incl. WhatsApp, env-gated), email + agent/call-centre intake, TTT, and an international referral network.

### ✅ Phase 1 — Core Case Workflow (COMPLETE)
- Case status flow: `pending → under_review → external_review → active → completed`
- `case_reviews` audit table, admin review queue, case detail with 6 action cards
- Patient affordability classification (`needs_charity_matching` auto-flag)
- Charity patient registration via `/api/charity/create-patient`

### ✅ Phase 2 — People & Roles (COMPLETE)
- Case Manager portal (`/case-manager`) with SLA countdown and event logging
- Nurse portal (`/nurse`) with contact tracking, prescriptions, lab schedules
- `case_sla_events` table; admin assigns nurse/CM from case detail page
- `caregiver_profiles` table; Financials and My Agreement tabs in caregiver portal

### ✅ Phase 3 — Insurance Portal (COMPLETE)
- Insurance portal (`/insurance-portal`) with member enrollment, cases, financials, agreement
- `insurance_agreements` table; admin manages accounts at `/admin/insurance`

### ✅ Phase 4 — Communication, Contracts & Financials (COMPLETE)
- Real-time case chat (`CaseChat.tsx`) via Supabase Realtime with file attachments
- Contract management at `/admin/contracts`; agreement tabs in all partner portals
- `case_financials` table; revenue reports at `/admin/reports` with Recharts charts
- Follow-up scheduling in admin case view; cron-triggered notifications (in-app + WhatsApp + push)

### ✅ Phase 5 — Automation, Reporting & Polish (COMPLETE)
- Chronic disease: `prescriptions` + `lab_schedules` tables; nurse manages both
- Daily cron at `/api/cron/reminders` for medication and lab reminders (in-app + WhatsApp + push via `sendNotification`)
- Admin reports: case volume trends, caregiver performance, CSV export
- `next-intl` wired ✅ — `messages/en.json` + `messages/ar.json` (299 keys) consumed via `useTranslations()` across portals
- `PrintButton.tsx` + `ShareButton.tsx` wired into `app/cases/[id]/page.tsx` ✅
- `/apps/mobile/` Expo app has real screens (no longer empty)

### ✅ Phase A — Demo Polish & UX (COMPLETE)
- `PrintButton`, `ShareButton`, `SupportWidget` built and wired; `CaregiverVerifyToggle` connected to `app/admin/users/page.tsx`; caregiver Profile tab live; language switcher in `SiteHeader`.

### ✅ Phase B — Arabic UI / RTL (CODE COMPLETE — needs clinical Arabic review)
- `app/layout.tsx` wraps `NextIntlClientProvider`, sets `dir="rtl"` for `ar`; `i18n/request.ts` does cookie locale detection; 9 portal components translated. **Medical Arabic still needs human clinical review before go-live.**

### ✅ Phase C — BUPA / Chronic Disease (COMPLETE)
- C.1 abnormal-lab escalation (`api/labs/mark-abnormal`), C.2 ICD-11 + Cold/ER in `CaseCreation`, C.3 CM call scheduling, C.4 SLA targets + countdown in `CaseManagerPortal`, C.5 repeat Rx cycle, C.6 `prescription_deliveries` (`api/prescriptions/delivery`), C.7 `external_reviewers` (`api/cases/[id]/external-reviewer`).

### ✅ Phase D — Partner Portal Maturity (COMPLETE)
- D.1 charity preferences (`api/charity/update-preferences`), D.2 insurer self-registration (`app/(public)/insurance-register` + `api/insurance/register`), D.3 insurer case decisions (`api/insurance/case-decision`), D.4 charity fund CSV report, D.5 provider specialty/`is_international`, D.6 caregiver reports, D.7 sponsor/government type, D.8 agreement tabs.

### ✅ Phase E — Feedback & Satisfaction (COMPLETE)
- E.1 `case_feedback` + `api/feedback` + `app/cases/[id]/feedback`, E.2 reopen (`api/cases/[id]/reopen` + `app/cases/[id]/reopen`), E.3 satisfaction follow-ups (`api/follow-ups`).

### ✅ Phase F — Mobile App (FULLY IMPLEMENTED — needs EAS account + device QA)
- Expo 51 + expo-router 3.5 + RN 0.74.5; Supabase-js with **SecureStore** session persistence; auth-gated routing in `app/_layout.tsx`. Every screen wired to live Supabase (no mocks). Tabs: Cases, Messages, Medications & Labs, Documents, Profile; plus `cases/[id]/index` (status/progress/reviews), `cases/[id]/chat`, `cases/new`, `(auth)/login|register`.
- **All earlier gaps closed (2026-06-17):**
  - **Build readiness (M0):** `apps/mobile/assets/*` (placeholder icons/splash), `eas.json` (dev/preview/prod), `.env.example`, `babel.config.js`, `metro.config.js` (monorepo), `app.json` plugins (notifications/image-picker/document-picker/av/secure-store/localization). `expo-doctor` 17/17; `tsc` clean.
  - **Screen parity (M1):** new-case adds emirate + payment + consent and fixes urgency (`emergency`, was `critical`); editable profile + language toggle; medications shows `prescription_deliveries` status.
  - **Realtime chat (M2):** `cases/[id]/chat.tsx` mirrors web `CaseChat` — `message_threads` + `supabase.channel(...).on('postgres_changes')`, attachments to `chat-attachments`, **text + image + file + voice (expo-av) + video**. Shares one thread with the web chat.
  - **Push (M3):** `phase12` `device_tokens` table; `lib/push.ts` registers Expo token on login (RLS upsert) + deep-links on tap; web `libs/push.ts` (Expo send) wired into `libs/notify.ts` as a 4th channel.
  - **Arabic/RTL (M4):** `lib/i18n.tsx` (`i18n-js` + `expo-localization`) + `lib/locales.ts` (en/ar); every screen uses `useT()`; profile toggle sets locale + `I18nManager` RTL.
- **Still needs YOU:** an **EAS/Expo account** (`eas init` to set `projectId`, then `eas build`) and an **on-device test** of push delivery (push doesn't work in Expo Go). Placeholder `assets/*` should be replaced with final art. Arabic medical terms need clinical review.

### ⚠️ Phase G — WhatsApp & Rich Media (CODE COMPLETE — WhatsApp not live)
- G.1 `libs/whatsapp.ts` (Twilio) + multi-channel `libs/notify.ts` (in_app/email/whatsapp). **WhatsApp is env-gated and inert until `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_WHATSAPP_FROM` + approved Twilio Content Templates (per-kind `TWILIO_CONTENT_*` SIDs) exist.**
- G.2 proactive notifications route through `notify` (WhatsApp arm dormant until creds set). **`whatsappKind` is now wired at every patient-facing proactive call site** (case submission, nurse/CM assignment, abnormal lab, repeat Rx, lab-due, satisfaction), so business-initiated sends use approved Content Templates rather than free text (which Twilio rejects outside the 24h window). Template kinds: `case_submitted | nurse_contact | cm_contact | lab_result | lab_due | repeat_rx | satisfaction` (see `libs/whatsapp-templates.ts`). The client-side `/api/notify` gateway and the `CaseReviewPanel` helper forward `whatsappKind`/`whatsappDetail`. Remaining go-live work is purely ops (creds + approved templates), no longer a code gap.
- G.3 voice/video in `CaseChat.tsx` ✅ (MediaRecorder + inline audio/video players).
- G.4 TLS in transit ✅; **at-rest PHI encryption for `messages.content` implemented** ✅ — AES-256-GCM via `libs/encryption.ts`, routed through the server gateway `app/api/messages` (web cookie / mobile Bearer), env-gated on `MESSAGE_ENCRYPTION_KEY` (passthrough until set, legacy plaintext stays readable). Chat disclaimer present. See `docs/message-encryption.md`.

### Extra (beyond original A–G roadmap, recently added)
- Email intake (`api/intake/email` + `app/admin/intake`), agent/call-centre intake (`app/agent` + `api/agent/create-case`), Government TTT (`api/cases/[id]/ttt`), international referral network. These pull several former "Phase H" items partially in-scope — see Phase H notes for what remains.

---

## Known Issues / Things to Watch

- **WhatsApp not live (biggest go-live blocker)** — `libs/whatsapp.ts` (Twilio) + `libs/notify.ts` are code-complete, and `whatsappKind` is now wired at every patient-facing proactive call site (so business-initiated sends use approved Content Templates, not free text). The WhatsApp channel is still **env-gated and inert** until `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_WHATSAPP_FROM` are set AND Twilio Content Templates are created/approved (per-kind `TWILIO_CONTENT_*` SIDs, incl. `TWILIO_CONTENT_LAB_DUE_*`). The remaining work is purely ops, not code. See `docs/whatsapp-activation.md`. The BUPA SLA loop (24hr text, lab results, Rx reminders) depends on this. Required by **both** docs. Until then those notifications fall back to email/in-app only.
- **Deployment / hosting** — not yet provisioned (Vercel + Supabase ready). `DEPLOYMENT.md` drafted. Migrations must be run in order in Supabase SQL Editor before first run.
- **Arabic clinical review** — strings are wired and `ar.json` is populated, but **medical terminology in Arabic must be reviewed by a clinician before go-live.** The translation scaffolding is done; the content is not signed off.
- **At-rest PHI encryption (G.4)** — ✅ implemented. `messages.content` is encrypted with AES-256-GCM (`libs/encryption.ts`); all client reads/writes route through the server gateway `app/api/messages` so the key stays server-only, and Realtime is used as a refetch signal. Env-gated on `MESSAGE_ENCRYPTION_KEY` — **passthrough until the key is provisioned** (existing plaintext rows remain readable; only post-key rows are encrypted). To go live, set the key in prod + set `EXPO_PUBLIC_API_URL` for mobile. See `docs/message-encryption.md`.
- **Responsive-web audit (Phase F)** — patient flows QA'd via gstack (landing, login, PatientDashboard, New Case) at 375/768/1280px + RTL: all responsive and clean. **Still pending:** admin / caregiver / nurse / case-manager / charity / insurance portals (need per-role logins).
- **i18n gaps found in QA (2026-06-17):**
  - ✅ **FIXED** — `CaseCreation.tsx` rendered raw key names (`caseCreation.step1Title`, the ICD dropdown, etc.) because `messages/en.json`+`ar.json` held a stale `caseCreation` block whose keys didn't match the rewritten component. Both files rebuilt with the full 37-key namespace (incl. `icd.01`–`icd.22`, `emirates.*`, urgency/payment/affordability). Verified 0 `MISSING_MESSAGE` errors in EN + AR.
  - ✅ **FIXED** — auth pages (`/login`, `/register`) were English-in-RTL when locale=ar. Added an `auth` namespace to both message files and wrapped both pages with `useTranslations("auth")`, plus `rtl:` icon/padding flips so the field icons sit on the correct side. Verified in EN + AR: 0 `MISSING_MESSAGE`, full translation, icons mirrored. (Note: the legacy `/signin` route — a redirect stub to `/login` with no internal links — was removed; `/login` is the sole canonical sign-in route.)
- **Slow dev/prod compile (environment)** — first-compile is pathologically slow (`/login` took 234s, 903 modules; `next build` appears to "hang" but is actually compiling). Warm loads are fast (~0.04s). Not a layout bug; investigate heavy imports / module graph before relying on CI build times.
- **Stripe & AI chat — REMOVED.** Both were out of scope per the design docs and are no longer in the codebase (no Stripe checkout; no GPT-4 `AISanadChat`). Fees remain a B2B/offline invoicing arrangement, tracked only in `case_financials`. Do not re-introduce either without explicit client sign-off.
- **SANAD doctor direct consultation (TVCD "Medical Consultation") — IMPLEMENTED.** Handled via the admin case-review panel: the `direct_advice` review type (phase8) lets a SANAD doctor provide advice and close a simple case **without referral**; the advice is surfaced to the patient on `app/cases/[id]/page.tsx` as "SANAD Medical Advice". Decision (2026-06): the existing admin-driven flow is sufficient — **no separate `sanad_doctor` role/portal**. This is distinct from the removed automated AI chat.
- **Insurance portal** — listed as "optional module" in TVCD but a **core business pillar** per SANADEE 25. Treated as required. Implemented (incl. self-registration + case decisions).
- **SANAD doctor direct consultation (Phase H.2)** — still not modeled. TVCD specifies a SANAD-employed doctor giving direct advice for simple cases (distinct from AI chat and from caregiver referral). Decide in/out of scope.
- **HCO→Charity flow** — Charity→HCO is implemented; the HCO-initiated direction has referral badges in admin but the full HCO-initiates-matching workflow is partial.
- **Stack deviation** — TVCD proposed a Microsoft/.NET + MS-SQL stack; the build is Next.js + Supabase. Confirm the client has formally accepted this.
- **Fee amounts:** individual subscription = 100 AED/year; SANAD service fee = 20% of total HCO bill.

---

## Implementation Phases — Reference

> **Phases A–G are now substantially implemented** (see Implementation Status above for the per-phase summary). The detailed sub-task breakdowns below are kept as a **historical/reference map** of what each phase covered and which files it touched — useful when tracing or extending a feature. Treat ✅ items as built; the only phase needing go-live work is **G (WhatsApp credentials/templates)**. **Phase H remains genuinely future scope.**

For what's *actually left to do*, see the active plan / the Known Issues section, not these sub-tasks.

---

### ✅ Phase A — Demo Polish & UX Requirements from TVCD *(implemented)*

**A.1 — Caregiver Self-Onboarding Form** *(required by TVCD — caregivers must register & set up profile)*
- Modify: `components/sanad/CaregiverPortal.tsx` — add Profile tab (specialty, license, languages, bio, fee, availability) + incomplete-profile banner
- New: `app/api/caregiver/update-profile/route.ts` — upserts `caregiver_profiles` using session
- Connect: `app/admin/users/CaregiverVerifyToggle.tsx` into `app/admin/users/page.tsx` (currently disconnected)

**A.2 — Print-Friendly Case Report** *(required by TVCD technical spec — "Print friendly format")*
- Modify: `app/cases/[id]/page.tsx` — import `PrintButton` (already at `components/sanad/PrintButton.tsx`); add `print:hidden` / `print:block` Tailwind utilities to hide nav/sidebars in print view

**A.3 — Content Sharing via Email & Social Media** *(required by TVCD technical spec — "Sharing content through e-mail or social media channels")*
- Modify: `app/cases/[id]/page.tsx` — add Share button with options: copy link, email summary, share to WhatsApp
- Scope: share case summary (not full medical records) for privacy compliance

**A.4 — Language Switcher UI** *(prerequisite for Phase B)*
- Modify: `components/sanad/SiteHeader.tsx` — EN | AR toggle that sets `locale` cookie and triggers page reload

**A.5 — Online Support Widget** *(required by TVCD technical spec — "Online support")*
- Add live chat or help widget for end-users to reach SANAD support
- Options: integrate Intercom/Crisp, or build a minimal support ticket form
- Note: this is distinct from patient-doctor case chat; this is website support

---

### ✅ Phase B — Arabic UI (RTL) *(code complete; needs clinical Arabic review)*

> **Priority:** High. The target market is explicitly the Middle East (SANADEE 25). Absence of Arabic is a significant commercial gap.

**B.1 — Wire next-intl** *(prerequisite for all B sub-tasks)*
- Modify: `app/layout.tsx` — wrap with `<NextIntlClientProvider>` passing locale-loaded messages; set `dir="rtl"` on `<html>` when locale is `ar`
- New/update: `i18n/request.ts` — locale detection from cookie set in A.4

**B.2 — Translate All Portal Components**
Replace ALL hardcoded English strings with `useTranslations()` in this order (most patient-facing first):
1. `SiteHeader`
2. `PatientDashboard`
3. `CaseCreation` — ICD dropdown labels, affordability options, document upload labels
4. `CaregiverPortal`
5. `CharityPortal`
6. `InsurancePortal`
7. `CaseManagerPortal`
8. `NursePortal`
9. All admin pages (`/admin/*`)

Expand `/messages/en.json` with all missing keys. Provide full Arabic translation in `/messages/ar.json`. **Medical terminology in Arabic requires human clinical review before going live.**

**B.3 — RTL Layout Adjustments**
- Add `rtl:flex-row-reverse`, `rtl:text-right`, `rtl:ml-*` → `rtl:mr-*` corrections across all portal components
- Ensure icon directions (arrows, chevrons) flip correctly under RTL
- Test all tables, modals, and forms in RTL mode

---

### ✅ Phase C — BUPA / Chronic Disease Completion *(implemented)*

> These features are explicitly defined in the SANADEE 25 BUPA flowchart and are required for the Insurance pillar to function correctly.

**C.1 — Abnormal Lab Result Escalation** *(required by SANADEE 25 BUPA flowchart)*
- DB migration: add `is_abnormal boolean default false`, `escalation_triggered_at timestamptz` to `lab_schedules`
- New: `app/api/labs/mark-abnormal/route.ts` — sets flag, creates `case_sla_events` entry, messages CM + patient, creates `case_reviews` entry with outcome `urgent_follow_up`
- Modify: `components/sanad/NursePortal.tsx` — "Mark as Abnormal" button on lab result rows
- Modify: `components/sanad/CaseManagerPortal.tsx` — "Abnormal Labs" alert tab showing escalated cases
- Per BUPA flowchart: abnormal result → new doctor consultation within 1 week → new Rx → pharmacy approval → home delivery

**C.2 — ICD-11 Disease Categorization** *(required by SANADEE 25 — 22 ICD-11 categories listed)*
- DB migration: add `icd_category varchar`, `icd_code varchar`, `case_category enum('cold','er')` to `cases`
  - `cold` = elective case → routes through SANADEE full workflow
  - `er` = emergency/acute → flag only; ambulatory workflow is future scope (Phase H)
- Modify: `components/sanad/CaseCreation.tsx` — replace free-text medical condition with ICD-11 top-level category dropdown (all 22 categories from design doc); add Cold/ER case selector
- Modify: `app/admin/cases/page.tsx` — add ICD category filter tab and column
- Modify: `app/admin/reports/page.tsx` — add ICD category breakdown chart

**C.3 — Case Manager Call Scheduling** *(required by SANADEE 25 — CM calls are explicitly timed steps)*
- Modify: `components/sanad/CaseManagerPortal.tsx` — "Schedule Call" modal that creates a `follow_ups` record with `type = 'call'`, links to `case_sla_events` milestone
- Show scheduled calls in patient dashboard as upcoming events

**C.4 — SLA Timer Enforcement** *(required by SANADEE 25 — 24hr / 24–48hr / 72–96hr targets exist in design doc; currently table exists but targets NOT enforced)*
- DB migration: add `target_hours int`, `actual_completed_at timestamptz` to `case_sla_events`; seed standard targets: nurse_contact=24, cm_first_call=48, cm_guidance=96
- Modify: `/case-manager` portal — display live SLA countdown per case with colour coding: green (on track), amber (<20% time remaining), red (breached)
- Modify: `app/admin/reports/page.tsx` — SLA compliance report: % of cases meeting each of the 3 targets; filterable by date range

**C.5 — BUPA Repeat Prescription Cycle** *(required by SANADEE 25 BUPA flowchart — 2-month repeat cycle)*
- DB migration: add `repeat_interval_days int default 60`, `next_due_date date` to `prescriptions`
- Modify: `/api/cron/reminders` — detect prescriptions where `next_due_date <= now() + 7 days`; notify nurse to arrange refill
- Modify: `components/sanad/NursePortal.tsx` — "Repeat Rx Due" queue showing prescriptions due within 7 days

**C.6 — Home Medication Delivery Tracking** *(required by SANADEE 25 BUPA flowchart — "Free home delivery")*
- DB migration: new `prescription_deliveries` table (`prescription_id`, `status enum('pending','dispatched','delivered')`, `delivery_date`, `notes`, `created_at`)
- New: `app/api/prescriptions/delivery/route.ts` — create/update delivery record
- Modify: `components/sanad/NursePortal.tsx` — delivery status column on prescription rows; update status controls
- Modify: `components/sanad/PatientDashboard.tsx` — medication delivery status card showing current delivery state

**C.7 — External Committee Review Workflow** *(required by SANADEE 25 — "Discussion with External committee" is an explicit step)*
- DB migration: new `external_reviewers` table (`case_id`, `reviewer_profile_id`, `specialization`, `notes`, `reviewed_at`)
- Modify: `app/admin/cases/[id]/page.tsx` — "Assign External Reviewer" action; when case is in `external_review` status, show external reviewer list and their notes
- Modify: `case_reviews` — add `review_type = 'external_committee'` value
- When all external reviewers have responded, admin can move case to `active` with consolidated recommendation

---

### ✅ Phase D — Partner Portal Maturity *(implemented)*

**D.1 — Charity Case Selection Preferences** *(required by TVCD — "Register and Set Preferences for Case Selection")*
- DB migration: new `charity_preferences` table (`charity_id`, `disease_areas text[]`, `emirates text[]`, `max_support_amount_aed numeric`, `support_types text[]`, `is_active boolean`)
- Modify: `components/sanad/CharityPortal.tsx` — add Preferences tab with form to set/update preferences
- New: `app/api/charity/update-preferences/route.ts`
- Modify: admin charity-matching UI — pre-filter eligible charities by their stated preferences when flagging a case for charity support

**D.2 — Insurance Company Self-Registration** *(required by TVCD — "Register and set profile information")*
- New: `app/(public)/insurance-register/page.tsx` — public registration form for insurance companies
- New: `app/api/insurance/register/route.ts` — creates user with `insurance` role, status `pending_approval`
- Modify: `app/admin/insurance/page.tsx` — add Pending Approval tab with approve/reject actions; approved companies gain portal access

**D.3 — Insurer Case Decision Workflow** *(required by TVCD — "Access progress for each case, SANAD given advice and make decisions about them")*
- DB migration: add `insurer_decision enum('pending','approved','rejected')`, `insurer_decision_notes text` to `cases`
- New: `app/api/insurance/case-decision/route.ts` — insurance user submits decision; updates case record
- Modify: `components/sanad/InsurancePortal.tsx` — Approve/Reject buttons with notes modal on each case; case list shows insurer decision status

**D.4 — Charity Fund Disbursement Report** *(required by TVCD — "Generate Reports on Supported Cases and Fund Allocation")*
- Modify: `components/sanad/CharityPortal.tsx` — add Reports tab with: supported cases table (case ID, patient, amount, date, status), fund allocation summary, CSV export button

**D.5 — Provider Specialty Matching** *(required by TVCD — "Assign patient cases to caregivers based on specialization and location")*
- DB migration: add `specialties text[]`, `location_emirate varchar`, `is_international boolean default false` to `providers`
- Modify: admin caregiver assignment UI — auto-filter provider list by case's ICD category match and patient's emirate
- `is_international` flag supports future international referral routing (Phase H)

**D.6 — Caregiver Report Generation** *(required by TVCD — "Access case histories and financial transactions" in Caregiver Portal)*
- Modify: `components/sanad/CaregiverPortal.tsx` — add Reports tab with: case history table (case ID, patient name, status, dates), financial transactions table (fees received, SANAD commission), CSV export

**D.7 — Sponsor / Government Support Type** *(required by SANADEE 25 — corporate sponsors and government are distinct revenue sources)*
- DB migration: add `sponsor_name varchar`, `sponsor_type enum('charity','corporate_sponsor','government')` to `charity_support` table
- Modify: admin charity-matching UI — allow assigning a corporate sponsor or government body instead of only a charity org
- Modify: `app/admin/reports/page.tsx` — break down financial support by sponsor type

**D.8 — Financial Agreement Review in Partner Portals** *(required by TVCD for all portals)*
- Charity portal: "Review Financial Agreements with SANAD" tab — show current contract terms, fee structure ✅ (partially done)
- Caregiver portal: "My Agreement" tab — show contracted rates, SANAD commission structure ✅ (partially done)
- Insurance portal: agreement tab ✅ (done)
- **Gap:** Charity portal agreement tab needs to display SANAD's role as financial controller for charity cases (TVCD: "SANAD would help the charity as a financial controller for the service")

---

### ✅ Phase E — Feedback & Satisfaction Tracking *(implemented)*

> Required by SANADEE 25 Individual Subscriber flow: "Case follow-up in the system and seek Feedback" and "Repeat in case needed till positive/acceptable feedback"

**E.1 — Patient Satisfaction Feedback** *(required by SANADEE 25)*
- DB migration: new `case_feedback` table (`case_id`, `patient_id`, `caregiver_rating int`, `care_quality_rating int`, `sanad_service_rating int`, `comments text`, `submitted_at timestamptz`)
- New: `app/cases/[id]/feedback/page.tsx` — feedback form shown after case closure
- Modify: `app/cases/[id]/page.tsx` — show "Rate your experience" CTA when `status = 'completed'`
- Modify: `app/admin/reports/page.tsx` — average ratings per caregiver in performance table

**E.2 — Case Re-opening Workflow** *(required by SANADEE 25 — "Repeat in case needed till positive/acceptable feedback")*
- If feedback rating is below threshold (e.g. < 3/5), allow patient or CM to re-open case
- Modify: `app/api/cases/[id]/reopen/route.ts` — sets status back to `under_review`, creates `case_reviews` audit entry with reason
- Modify: `components/sanad/PatientDashboard.tsx` — "Request re-review" button on completed cases with low feedback

**E.3 — Follow-up Call Scheduling After Caregiver Treatment** *(required by TVCD — "Schedule follow-up communication for ongoing cases to get feedback from patients about treatment provided to them by caregivers and ensure their satisfaction")*
- Modify: `app/admin/cases/[id]/page.tsx` — "Schedule Follow-up" action creates a `follow_ups` record with `type = 'satisfaction_check'`
- Modify: `/api/cron/reminders` — send email/WhatsApp reminders for upcoming satisfaction follow-ups

---

### ✅ Phase F — Mobile App *(built; needs device QA + responsive web audit)*

Location: existing `/apps/mobile/` Expo scaffold. Share Supabase config via `/packages/supabase/`.

> Required by TVCD: "The SANAD application will be accessible through a specialized mobile application for patients"

**Screens (patient flows only for Phase F):**
1. Auth — login + register (mirrors web auth)
2. Dashboard — active cases list with status badges
3. Case Detail — status, progress bar, appointments, SLA step indicators
4. New Case — mobile case creation form (ICD category dropdown, document upload)
5. Chat — Supabase Realtime case chat, mirrors `CaseChat.tsx`; include file/image/voice upload
6. Documents — Expo ImagePicker + camera → `/api/documents/upload` (medical reports, diagnostic images, prescriptions)
7. Profile — patient profile edit, preferred language toggle
8. Notifications — push notification inbox

**Infrastructure:**
- Expo Router + NativeWind + EAS Build
- Push via Expo Notifications + existing `libs/push.ts`
- Shared Supabase client from `/packages/supabase/`

**Responsive web** *(required by TVCD — "Responsive Design" is a listed technical spec)*:
- All web portals must also be fully functional on mobile browsers and tablets
- Audit all portal components for mobile breakpoint correctness

---

### ⚠️ Phase G — WhatsApp & Rich Media Communication *(code complete; WhatsApp not live until creds + templates)*

> **This phase is REQUIRED by both source design documents and is a business-critical gap, not optional.**
> TVCD: "SANAD will feature an intuitive chat interface, similar to WhatsApp or integrated to WhatsApp (according to customer needs)"
> SANADEE 25 BUPA flowchart: system sends WhatsApp/text to patient within 24hr of case submission as a core SLA step.

**G.1 — WhatsApp Business API Integration** *(Twilio)*
- `libs/whatsapp.ts` — wrapper around the Twilio Messages API (WhatsApp channel)
- Proactive sends route through `sendNotification()` (`libs/notify.ts`) → `sendWhatsApp()`
- Add to `.env.local`: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, and per-kind `TWILIO_CONTENT_*_EN/_AR` Content SIDs
- Create + approve Twilio Content Templates (case confirmation, nurse contact, CM update, lab result, prescription reminder, satisfaction)

**G.2 — System-Generated Proactive WhatsApp Notifications** *(required by SANADEE 25 BUPA flowchart)*
- Modify: `/api/cron/reminders` — send WhatsApp (not only email) for:
  - Case submission confirmation (immediate, within minutes)
  - Nurse assigned notification (within 24hr SLA)
  - CM first contact confirmation (within 24–48hr SLA)
  - Prescription reminders (2 days before `next_due_date`)
  - Lab test due reminders
  - Abnormal lab result alert to patient and CM
  - Satisfaction follow-up request after case closure
- All WhatsApp messages must also be saved to `messages` table for audit trail (TVCD: "All communication messages are saved and archived for future reference")

**G.3 — Voice & Video Clip Support in Case Chat** *(required by TVCD — "Ability to send images, documents, voice or video clips")*
- Modify: `components/sanad/CaseChat.tsx`:
  - Add voice recording via MediaRecorder API → upload to Supabase Storage (`chat-attachments`) → send as message attachment
  - Add video clip upload (file picker, size-limited)
  - Render audio player inline for voice clips
  - Render video player inline for video clips
- Ensure `chat-attachments` bucket CORS allows browser-side audio/video uploads
- Add `attachment_type enum('image','document','voice','video')` to messages or chat_attachments table

**G.4 — Encrypted Messaging Compliance** *(required by TVCD — "Secure Communication: Encrypted messaging between patients and doctors for privacy and confidentiality")*
- Audit `CaseChat.tsx` transport security (Supabase Realtime uses TLS — already compliant)
- Add at-rest encryption for `messages.content` field if PHI (protected health information) is stored
- Document encryption posture (in-transit: TLS ✅; at-rest: to be confirmed)
- Add privacy/confidentiality disclaimer to chat UI

---

### 🔲 Phase H — Future / Out-of-Scope for Current Build

The following appear in design documents but are deferred beyond the current roadmap:

**H.1 — Call Centre Integration**
Toll-free number intake; case creation by a call centre agent on behalf of a patient. SANADEE 25 specifies a 6-day/8-hr call centre as one of three access channels. Requires a new `agent` role and case-creation-on-behalf-of workflow. Out of scope for web platform build.

**H.2 — SANAD Doctor Direct Consultation**
TVCD specifies that for simple cases not requiring referral, a SANAD-employed doctor provides direct medical advice within the platform (diagnosis, treatment options, next steps). This is distinct from AI chat and from caregiver referral. Requires a `sanad_doctor` sub-role, a consultation request/response workflow, and a way to mark cases as "advice only" vs "referred." Not currently modeled.

**H.3 — International Referral Network**
Routing cases to international HCOs. SANADEE 25 explicitly shows an "International affiliation network" in the operating network diagram. `providers.is_international` flag planned in D.5; the actual international partner directory, referral workflow, and Treatment Travel Abroad (TTT) logistics are future scope.

**H.4 — Government TTT Abroad Cases**
Government-sponsored treatment travel abroad is listed as a revenue source in SANADEE 25. Not modeled in current schema. Would require a `government` partner role and a TTT case type.

**H.5 — Ambulatory / ER Case Routing**
ER cases are flagged in the Cold/ER classification (Phase C.2) but the actual ambulatory service workflow is explicitly marked "Future scope" in SANADEE 25. Do not build the routing workflow; only the flag.

**H.6 — Replication Outside UAE**
Stage 5 of the SANADEE 25 business operation phases. Multi-region/multi-country support. Not in scope.

**H.7 — Corporate Sponsor & Local HCP Agreement Management**
SANADEE 25 lists "Local agreements with HCPs" and "Local agreements with HCOs: Private & Public sector" as revenue sources. The `providers` table covers HCOs but individual HCP agreements (not as caregivers but as revenue partners) are not modeled.

---

## Environment Variables Required

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Cron security
CRON_SECRET=...

# At-rest PHI encryption for messages.content (optional; passthrough until set).
# Server-only — never prefix NEXT_PUBLIC_. See docs/message-encryption.md.
MESSAGE_ENCRYPTION_KEY=

# Mobile only (apps/mobile/.env): point the app at the deployed web app so chat
# reads/writes route through the encrypting /api/messages gateway. Required once
# MESSAGE_ENCRYPTION_KEY is set in production.
# EXPO_PUBLIC_API_URL=https://your-web-app.example.com

# WhatsApp via Twilio (Phase G — not yet configured)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
# Per-kind Content SIDs (HX…): TWILIO_CONTENT_<KIND>_EN/_AR — see docs/whatsapp-activation.md

# Storage — Supabase Storage (no AWS). Create buckets via supabase/storage-setup.sql.
# Uses the existing NEXT_PUBLIC_SUPABASE_URL / keys above; no extra storage vars needed.
```

## Running the App

```bash
npm install
npm run dev
```

Run all phase migrations in order in the Supabase SQL Editor before first run.
Canonical order (run each once, top to bottom): `schema.sql` → `phase1` → `phase2`
→ `phase3` → `phase4` → `phase5` → `phase6` → `phase8` → `phase9` → `phase10` →
`phase-c7` → `phase-remaining` → `phase12` → `phase13` → **`phase14`** → `rls-fix` →
`security-hardening` → `rls-recursion-fix` → `perf-indexes` → `storage-setup`.
Do not stop early — `phase13` (co-pay split) and `phase14` (`support_tickets`) are required.

---

## Feature Checklist — 1-to-1 with Design Documents

This section maps every explicitly stated feature in both source documents to its implementation status.

> ⚠️ **Note:** Some rows below still carry the older "🔲 Phase X" / 63%-era markers. The authoritative current status is the **Implementation Status** section near the top of this file (Phases A–G implemented; only WhatsApp go-live + deployment + clinical Arabic review outstanding). Where a row here says "🔲 Phase A–G", read it as **done** unless it's a Phase H item.

### From TVCD Technical Proposal

#### Scope of Work
| Feature | Status |
|---|---|
| Software System Architecture | ✅ Implemented |
| Software design | ✅ Implemented |
| Software development | 🔄 In progress (~85% of in-scope functionality) |
| Software deployment | 🔲 Pending |
| Hosting on operation servers | 🔲 Pending (Vercel/Supabase ready) |
| Training | 🔲 Out of scope for dev |
| Fixing defects | 🔲 Ongoing |
| After Sales Maintenance | 🔲 Post-launch |

#### Technical Specifications
| Feature | Status |
|---|---|
| High Performance (response time, page load, report display) | ✅ Next.js App Router + Supabase |
| Print-friendly format | 🔲 Phase A.2 (`PrintButton.tsx` exists, not wired) |
| Sharing content via email or social media | 🔲 Phase A.3 |
| Online support | 🔲 Phase A.5 |
| Cross-browser compatibility (IE8+, Chrome, Firefox, Opera) | ✅ Standard Next.js build |
| Responsive design (mobile and tablet) | 🔄 Partially done — needs audit (Phase F) |

#### Technology Stack
| Feature | Status |
|---|---|
| .NET Platform / Windows | ❌ Not applicable — project uses Next.js (client decision) |
| MS-SQL Server | ❌ Not applicable — project uses Supabase/PostgreSQL |
| C# server-side | ❌ Not applicable — project uses TypeScript |
| HTML5, JavaScript, jQuery, React JS | ✅ React/Next.js |
| CSS | ✅ Tailwind CSS |
| N-tier architecture | ✅ Next.js app layer + Supabase DB layer |
| ASP.NET Core | ❌ Not applicable |

> **Note:** TVCD proposed a Microsoft stack. The actual implementation uses Next.js + Supabase. This is a known deviation — confirm client has accepted this.

#### Patient Interface (Web and Mobile App)
| Feature | Status |
|---|---|
| Patient registration on platform | ✅ Implemented |
| Profile creation with medical condition description | ✅ Implemented |
| Upload medical reports, diagnostic images, prescriptions | ✅ Implemented (documents table + Supabase Storage) |
| Patient self-registration | ✅ Implemented |
| Patient registration through charity | ✅ Phase 1 (`/api/charity/create-patient`) |
| Case creation for registered patient | ✅ Implemented (`/cases/new`) |
| Case review by SANAD staff | ✅ Phase 1 (admin case review panel) |
| Request additional tests / radiological procedures | ✅ Phase 1 (`test_request` review type) |
| Doctor provides diagnosis, treatment, next steps | 🔄 Partially (admin review notes) — SANAD doctor direct consultation not modeled (Phase H.2) |
| Referral to specialized caregivers | ✅ Phase 2 (caregiver assignment) |
| Charity Case Advise and Referral | ✅ Phase 1 + Phase 3 |
| SANAD as financial controller for charity cases | 🔲 Phase D.8 (agreement display gap) |
| Charity Support for Financially Struggling Patients | ✅ Phase 1 (needs_charity_matching flag) |
| Patient indicates financial situation in app | ✅ Phase 1 (affordability_level field) |
| Platform matches patients with relevant charities | ✅ Phase 1 (admin charity-matching) |
| Medical Consultation for simple cases (SANAD doctor) | 🔲 Phase H.2 (future scope) |
| Continuous communication via WhatsApp-like chat | 🔄 Chat built (Phase 4); WhatsApp integration missing (Phase G.1) |
| All messages saved and archived | ✅ Messages table; Supabase Realtime |
| Send images in chat | ✅ Phase 4 (file attachments) |
| Send documents in chat | ✅ Phase 4 (file attachments) |
| Send voice clips in chat | 🔲 Phase G.3 |
| Send video clips in chat | 🔲 Phase G.3 |

#### System Administration Portal
| Feature | Status |
|---|---|
| View and manage registered patient profiles | ✅ Admin users page |
| Access and review uploaded medical documents and images | ✅ Admin case detail |
| Request additional information, tests, or procedures from patients | ✅ Phase 1 |
| Schedule follow-up communication for ongoing cases | ✅ Phase 4 |
| Get feedback from patients about caregiver treatment | 🔲 Phase E.3 |
| Assign patient cases to caregivers by specialization and location | 🔄 Phase 2 (assignment done; specialty filtering in Phase D.5) |
| Provide treatment recommendations | ✅ Phase 1 (review notes) |
| Monitor patient feedback on caregiver services | 🔲 Phase E.1 |
| Manage contractual agreements with caregivers | ✅ Phase 4 (`/admin/contracts`) |
| Identify patients eligible for financial aid | ✅ Phase 1 (`needs_charity_matching` flag) |
| Facilitate data sharing with relevant charities | ✅ Phase 1 (charity-matching workflow) |
| Establish agreements with charities regarding funding | ✅ Phase 4 (contracts) |
| Ensure follow-ups to verify patient satisfaction | 🔲 Phase E.3 |
| Manage contractual agreements with charities | ✅ Phase 4 |
| Track patient case statuses over time | ✅ Phase 4 (`/admin/reports`) |
| Generate reports on transferred cases to caregivers and charities | ✅ Phase 4 (partially) |
| Evaluate service efficiency and caregiver performance | 🔄 Phase 5 (basic); caregiver ratings missing (Phase E.1) |

#### Caregiver Portal
| Feature | Status |
|---|---|
| Registration & Profile Setup | 🔄 Profile setup incomplete (Phase A.1) |
| Case Management — review and accept cases with documentation | ✅ Phase 2 |
| Report Generation — case histories | 🔲 Phase D.6 |
| Report Generation — financial transactions | 🔲 Phase D.6 |

#### Charity Portal
| Feature | Status |
|---|---|
| Register and Set Preferences for Case Selection | 🔲 Phase D.1 |
| Add their patients and manage their profiles | ✅ Phase 1 (`/api/charity/create-patient`) |
| Access Patient Cases & Documentation | ✅ Phase 1 |
| Review Financial Agreements with SANAD | 🔄 Partial (Phase D.8 gap) |
| Generate Reports on Supported Cases and Fund Allocation | 🔲 Phase D.4 |

#### Insurance Companies Portal (Optional Module — treated as required)
| Feature | Status |
|---|---|
| Register and set profile information | 🔲 Phase D.2 (public self-registration missing) |
| Set and review financial agreements with SANAD | ✅ Phase 3 |
| Add their patients, manage profiles, upload documents | ✅ Phase 3 |
| Access progress for each case, SANAD given advice | ✅ Phase 3 |
| Make decisions about cases (approve/reject) | 🔲 Phase D.3 |
| Generate reports on financial obligations towards SANAD | 🔄 Phase 3 (basic); detailed per-case financials incomplete |

#### Key Features Summary
| Feature | Status |
|---|---|
| Patient Registration | ✅ |
| Document & Image Upload (secure storage) | ✅ |
| Doctor Review (case analysis + recommendations) | 🔄 Partial (Phase H.2 gap for SANAD doctor) |
| Case Transfer (referral to specialized caregivers) | ✅ |
| Additional Test Requests | ✅ |
| Charity Support Integration | ✅ |
| Secure Communication (encrypted messaging) | 🔲 Phase G.4 |
| Multilingual Support | 🔲 Phase B (files exist, not wired) |
| Global service (multi-country) | 🔲 Phase H.6 |

#### After Sales Services (SLA)
| Feature | Status |
|---|---|
| 24x7 support availability | 🔲 Operational, not platform feature |
| Response within 4 hours | 🔲 Operational |
| Problem solution within 2 working days | 🔲 Operational |
| Remote Support Service | 🔲 Operational |
| 20% annual maintenance fee | 🔲 Invoiced offline |

### From SANADEE 25 Design Document

#### Business Pillars
| Feature | Status |
|---|---|
| Individual subscriber flow (100 AED/yr + 20% HCO) | ✅ Phase 3 (fee tracking in case_financials) |
| Charity organization flow (Charity→HCO) | ✅ Phase 1 |
| Charity organization flow (HCO→Charity) | 🔲 Not modeled — HCO initiates charity matching |
| Insurance company flow (BUPA chronic disease) | ✅ Phase 3 |
| Government TTT Abroad | 🔲 Phase H.4 |
| Corporate sponsors | 🔲 Phase D.7 |
| Local HCP agreements | 🔲 Phase H.7 |
| Local HCO agreements (private & public) | 🔄 providers table exists; agreements partial |

#### How the Platform Works (Patient Journey)
| Feature | Status |
|---|---|
| Patient submits request via platform | ✅ |
| Platform call centre intake | 🔲 Phase H.1 |
| Email intake | 🔲 Email-to-case not implemented |
| Financial aid assessment at intake | ✅ (affordability_level) |
| Cash patient routing | ✅ |
| Insured patient routing | ✅ |
| Co-pay patient routing | ✅ (phase13 — case_financials co-pay split: patient + charity portions) |

#### SANADEE Operational Workflow
| Feature | Status |
|---|---|
| Internal committee discussion | ✅ Phase 1 (admin review) |
| External committee discussion | 🔲 Phase C.7 |
| Revert with recommendations | ✅ Phase 1 (review notes + case assignment) |
| 24hr nurse contact SLA | 🔲 Phase C.4 (table exists; not enforced) |
| 24–48hr Case Manager first call SLA | 🔲 Phase C.4 |
| 72–96hr CM guidance SLA | 🔲 Phase C.4 |
| Referral to local network | ✅ Phase 2 (caregiver assignment) |
| Referral to international network | 🔲 Phase H.3 |
| Case follow-up and feedback seeking | 🔲 Phase E.1 |
| Case closure on positive feedback | 🔲 Phase E.2 |
| Case re-opening on negative feedback | 🔲 Phase E.2 |

#### BUPA Chronic Disease Workflow
| Feature | Status |
|---|---|
| System WhatsApp/text to patient within 24hr | 🔲 Phase G.2 |
| Nurse contacts patient, requests all information | ✅ Phase 2 (nurse portal) |
| Case Manager confirms documents, provides reassurance | ✅ Phase 2 (CM portal) |
| CM provides guidance and next steps | ✅ Phase 2 |
| Referral to local or international network | 🔄 Local ✅; International 🔲 Phase H.3 |
| Repeat Rx every 2 months | 🔲 Phase C.5 |
| Nurse arranges pharmacy dispensing | 🔲 Phase C.5 |
| Home medication delivery (free) | 🔲 Phase C.6 |
| Follow-up call confirming receipt and condition | 🔲 Phase E.3 |
| Lab tests due per chronic condition | ✅ Phase 2 (lab_schedules) |
| Lab results emailed to patient + WhatsApp | 🔲 Phase G.2 (email exists; WhatsApp missing) |
| CM calls to discuss lab results | 🔲 Phase C.3 |
| Abnormal lab result escalation | 🔲 Phase C.1 |
| New consultation triggered by abnormal results | 🔲 Phase C.1 |
| New Rx → pharmacy approval → delivery | 🔲 Phase C.1 + C.6 |

#### Disease Areas
| Feature | Status |
|---|---|
| ICD-11 all 22 categories supported | 🔲 Phase C.2 |
| Focus on high-burden therapy areas (pharma market data) | 🔲 Phase C.2 (ICD filter in reports) |
| Cold Case classification | 🔲 Phase C.2 |
| ER Case classification (flag only; ambulatory future) | 🔲 Phase C.2 |

#### Affordability Framework
| Feature | Status |
|---|---|
| Patients able to afford — cash routing | ✅ |
| Patients partially unable to afford — co-pay + charity | ✅ (phase13 co-pay split in case_financials) |
| Patients completely unable to afford — full charity | ✅ |
| ER case routing (public hospital, private, clinic, social) | 🔲 Phase H.5 |
| Cold case routing through SANADEE | ✅ |

#### Business Operation Phases (SANADEE 25 Roadmap)
| Stage | Description | Platform Status |
|---|---|---|
| Stage 1 | Approach charitable organizations | ✅ Charity portal built |
| Stage 1 parallel | Start BUPA chronic disease project | ✅ Insurance + BUPA workflow built |
| Stage 2 | Expand BUPA to more specialties (cost saving) | 🔄 Insurance portal supports this |
| Stage 3 | Expand to other insurance companies | ✅ Insurance portal is generic |
| Stage 3 parallel | Individual subscriptions | ✅ Patient portal supports this |
| Stage 4 | Expand medical care outside UAE | 🔲 Phase H.3 / H.4 |
| Stage 5 | Replicate model outside UAE | 🔲 Phase H.6 |