# SANAD — Medical Concierge Platform

SANAD (SANADEE) is a **medical concierge platform** based in the UAE. It is not a healthcare
provider — it acts as a guide that navigates patients through the treatment journey by connecting
them with the right caregivers, charities, and insurance companies.

**Three business pillars:**

1. **Individual subscribers** — patients/caregivers pay 100 AED/year; SANAD earns 20% of the HCO bill.
2. **Charity organizations** — route low-affordability patients to contracted HCOs at optimized cost.
3. **Insurance companies** — reduce cost, manage chronic-disease follow-up, get referral advice (BUPA is the first partner).

> See [`CLAUDE.md`](./CLAUDE.md) for the full product context, design-doc mapping, and implementation status.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS + DaisyUI + shadcn/ui |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth |
| Notifications | In-app messages + WhatsApp (Twilio) + Expo push |
| Storage | Supabase Storage (`documents` + `chat-attachments` buckets) |
| Charts | Recharts |
| Animation | Framer Motion |
| Mobile | Expo (React Native) — `apps/mobile` |
| Tests | Jest + ts-jest |

---

## Getting Started

```bash
npm install
npm run dev          # start the web app (http://localhost:3000)
npm test             # run the Jest suite
npm run build        # production build
```

Run all phase migrations in order in the Supabase SQL Editor before first run.
Canonical order: `schema.sql` → `phase1` → `phase2` → `phase3` → `phase4` → `phase5` →
`phase6` → `phase8` → `phase9` → `phase10` → `phase-c7` → `phase-remaining` →
`phase12` → `phase13` → `phase14` → `rls-fix` → `security-hardening` →
`rls-recursion-fix` → `perf-indexes` → `storage-setup`.

Copy `.env.example` to `.env.local` and fill in the variables (see [Environment Variables](#environment-variables)).

---

## User Roles & Portals

| Role | Portal | Key Capabilities |
|---|---|---|
| `patient` | `/dashboard` | Submit cases, upload documents, track status, chat |
| `caregiver` | `/dashboard` | Manage assigned cases, profile, financials, reports |
| `charity` | `/dashboard` | Browse cases, approve support, register patients, fund reports |
| `admin` | `/admin` | Full case review, assignment, users/providers, analytics |
| `case_manager` | `/case-manager` | Assigned cases, SLA timelines, schedule calls, closure |
| `nurse` | `/nurse` | Patient contact, prescriptions, lab scheduling, delivery |
| `insurance_company` | `/insurance-portal` | Enrollment, case progress, insurer decisions, agreements |
| `agent` | `/agent` | Call-centre intake — log toll-free calls as cases |

---

## Codebase Directory

```
SANAD/
├── app/                                    # Next.js App Router
│   ├── (public)/                           # Marketing / public pages
│   │   ├── page.tsx                         #   Landing page
│   │   ├── layout.tsx
│   │   ├── plans/                           #   Pricing/plans
│   │   ├── privacy/  terms/                 #   Legal
│   │   ├── insurance/                       #   Insurance marketing page
│   │   └── insurance-register/             #   Insurer self-registration (Phase D.2)
│   │
│   ├── admin/                              # Admin portal (role: admin)
│   │   ├── page.tsx  layout.tsx
│   │   ├── cases/                          #   Case queue + review
│   │   │   ├── page.tsx
│   │   │   ├── [id]/                        #     Case detail + CaseReviewPanel
│   │   │   └── new/                         #     Admin/HCO case creation + HcoReferralForm
│   │   ├── charity/                        #   Charity matching + actions
│   │   ├── contracts/                      #   Contract management
│   │   ├── insurance/                      #   Insurer accounts + approval
│   │   ├── intake/                         #   Email intake review
│   │   ├── patients/                       #   Patient management
│   │   ├── providers/                      #   Provider directory + verify/intl toggles
│   │   ├── reports/                        #   Analytics + revenue charts
│   │   ├── support/                        #   Support ticket triage
│   │   └── users/                          #   User management + role switching
│   │
│   ├── agent/                              # Call-centre agent portal + LogCallForm
│   ├── case-manager/                       # Case Manager portal (SLA, calls, closure)
│   ├── nurse/                              # Nurse portal (Rx, labs, delivery)
│   ├── insurance-portal/                   # Insurance company portal
│   │   ├── cases/  financials/  patients/
│   │   └── page.tsx  layout.tsx
│   │
│   ├── dashboard/                          # Role-based dashboard router
│   │   ├── page.tsx  layout.tsx  DashboardClient.tsx
│   ├── cases/                              # Patient-facing case pages
│   │   ├── new/                            #   Case submission
│   │   └── [id]/                            #   Case view + feedback + reopen
│   ├── account/  settings/  progress/      # Patient account/utility pages
│   ├── case-closure/  submit-case/         # Standalone flow pages
│   ├── login/  register/                    # Auth pages
│   │
│   ├── api/                                # Route handlers (server)
│   │   ├── admin/                          #   create-case, create-user, email-intake, support-ticket
│   │   ├── agent/create-case/
│   │   ├── auth/callback/
│   │   ├── caregiver/update-profile/
│   │   ├── cases/                          #   [id]/external-reviewer, reopen, ttt; notify-submission
│   │   ├── charity/                        #   create-patient, endorse-case, update-preferences
│   │   ├── cron/reminders/                 #   Daily reminder cron (Rx/labs/follow-ups)
│   │   ├── documents/upload/
│   │   ├── feedback/  follow-ups/
│   │   ├── insurance/                      #   case-decision, link-member, register
│   │   ├── intake/email/
│   │   ├── labs/mark-abnormal/
│   │   ├── messages/                       #   Encrypting message gateway (Phase G.4)
│   │   ├── notify/  files/
│   │   ├── prescriptions/delivery/
│   │   └── support/
│   │
│   ├── layout.tsx  globals.css             # Root layout (i18n/RTL) + styles
│   ├── error.tsx  not-found.tsx            # Error boundaries
│   └── icon.png  favicon.ico  opengraph-image.png
│
├── components/
│   ├── sanad/                              # Core domain components
│   │   ├── PatientDashboard.tsx
│   │   ├── CaregiverPortal.tsx
│   │   ├── CharityPortal.tsx
│   │   ├── InsurancePortal.tsx
│   │   ├── CaseManagerPortal.tsx
│   │   ├── NursePortal.tsx
│   │   ├── CaseCreation.tsx  CaseChat.tsx
│   │   ├── CaseClosure.tsx  ProgressTracking.tsx
│   │   ├── PatientRegistration.tsx
│   │   ├── ReportsCharts.tsx
│   │   ├── PrintButton.tsx  ShareButton.tsx  SupportWidget.tsx
│   │   └── SiteHeader.tsx  SiteFooter.tsx
│   ├── ui/                                 # shadcn/ui primitives (button, card, dialog, …)
│   ├── ButtonAccount.tsx  LayoutClient.tsx
│
├── libs/                                   # Server/shared libraries
│   ├── supabase/                           #   client.ts, server.ts, admin.ts, middleware.ts
│   ├── notify.ts                           #   Multi-channel notify (in-app/email/WhatsApp/push)
│   ├── whatsapp.ts  whatsapp-templates.ts  #   Twilio WhatsApp (Phase G)
│   ├── push.ts                             #   Expo push send
│   ├── encryption.ts                       #   AES-256-GCM for messages.content (Phase G.4)
│   ├── messages-client.ts  fileUrl.ts
│   ├── api.ts  seo.tsx
│
├── lib/utils.ts                            # cn() + misc utilities (shadcn)
│
├── i18n/request.ts                         # next-intl locale detection (cookie)
├── messages/                               # Translations
│   ├── en.json
│   └── ar.json
├── middleware.ts                           # Supabase session + locale middleware
│
├── supabase/                               # SQL migrations (run in order)
│   ├── schema.sql
│   ├── phase1-…phase14-migration.sql
│   ├── phase-c7-migration.sql  phase-remaining-migration.sql
│   ├── rls-fix / rls-recursion-fix / security-hardening
│   ├── perf-indexes-migration.sql
│   └── storage-setup.sql
│
├── apps/mobile/                            # Expo (React Native) mobile app
│   ├── app/                                #   expo-router
│   │   ├── (auth)/                         #     login, register
│   │   ├── (tabs)/                         #     index, documents, medications, messages, profile
│   │   ├── cases/                          #     [id]/index, [id]/chat, new
│   │   └── _layout.tsx                     #     auth-gated routing
│   ├── lib/                                #   supabase, push, i18n, locales, messages
│   ├── assets/                             #   icons + splash
│   ├── app.json  eas.json                  #   Expo + EAS build config
│   ├── babel.config.js  metro.config.js
│   └── package.json  tsconfig.json
│
├── packages/types/                         # Shared TS types/constants (workspace)
│
├── tests/                                  # Jest tests
│   ├── encryption.test.ts  notify.test.ts  push.test.ts
│   ├── whatsapp.test.ts  whatsapp-templates.test.ts
│   ├── i18n-parity.test.ts  rls.integration.test.ts
│
├── loadtest/                               # k6 load tests + seed (main.js, realtime-cap.js)
├── scripts/qa-accounts.mjs                 # QA account seeding
│
├── docs/                                   # Operational docs
│   ├── message-encryption.md  whatsapp-activation.md
│   ├── whatsapp-templates-copy.md  phase2-message-rls.md
│   └── PRE-DEPLOY-SETUP.md
│
├── types/                                  # Global type declarations
├── public/                                 # Static assets
│
├── CLAUDE.md                               # Full product + implementation context
├── IMPLEMENTATION.md  HANDOVER.md          # Implementation snapshot + handover
├── DEPLOYMENT.md  DEPLOYMENT-TODO.md  PRE-DEPLOY-CHECKLIST.md
├── DESIGN-PARITY-AUDIT.md  SECURITY-AUDIT.md
│
├── next.config.js  tailwind.config.js  postcss.config.js
├── tsconfig.json  jest.config.js  vercel.json
├── next-sitemap.config.js  components.json  config.ts
├── package.json  package-lock.json
└── .env.example  .eslintrc.json  .github/workflows/ci.yml
```

---

## Database Schema (high level)

Core tables (see `supabase/*.sql` for the full DDL):

- **`profiles`** — users + role (`patient | caregiver | charity | admin | case_manager | nurse | insurance_company | agent`)
- **`cases`** — case core, status flow, affordability, assignment, ICD, intake channel, TTT, insurer decision
- **`case_reviews`** — audit trail of every admin action on a case
- **`case_sla_events`** — SLA milestone tracking with target hours + live countdown
- **`charity_support`** — charity/sponsor/government funding per case
- **`messages`** — in-app messaging (AES-256-GCM at rest via the `/api/messages` gateway)
- **`documents`** — uploaded medical reports/images/prescriptions
- **`providers`** — healthcare provider directory (specialties, emirate, international)
- **`caregiver_profiles`**, **`insurance_agreements`**, **`charity_preferences`** — partner detail/contracts
- **`case_financials`** — revenue tracking (subscription, 20% HCO fee, co-pay split)
- **`prescriptions`**, **`prescription_deliveries`**, **`lab_schedules`** — chronic-disease loop
- **`case_feedback`**, **`external_reviewers`**, **`support_tickets`** — feedback, committee, support
- **`device_tokens`** — Expo push tokens per device
- **`activity_log`** — user activity feed

---

## Environment Variables

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Cron security
CRON_SECRET=

# At-rest PHI encryption for messages.content (server-only; passthrough until set)
MESSAGE_ENCRYPTION_KEY=

# WhatsApp via Twilio (env-gated; inert until set + templates approved)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
# Per-kind Content SIDs: TWILIO_CONTENT_<KIND>_EN/_AR — see docs/whatsapp-activation.md

# Mobile only (apps/mobile/.env): point app at deployed web /api/messages gateway
# EXPO_PUBLIC_API_URL=https://your-web-app.example.com
```

---

## Status & Docs

- Implementation status, design-doc feature mapping → [`CLAUDE.md`](./CLAUDE.md)
- Deployment → [`DEPLOYMENT.md`](./DEPLOYMENT.md), [`PRE-DEPLOY-CHECKLIST.md`](./PRE-DEPLOY-CHECKLIST.md)
- Security → [`SECURITY-AUDIT.md`](./SECURITY-AUDIT.md)
- Handover → [`HANDOVER.md`](./HANDOVER.md)

Overall: ~85% of in-scope functionality built. Main go-live items are WhatsApp credentials/templates,
hosting provisioning, and clinical Arabic review.
