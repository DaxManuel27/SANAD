# SANAD — Implementation Reference

> ⚠️ **HISTORICAL SNAPSHOT (pre-Phase-1 / pre-pivot). Superseded by `CLAUDE.md`.**
> This file documents an earlier version of SANAD and is kept for reference only. Several things listed below have since been **removed and are NOT in the current codebase**: Stripe checkout/subscriptions (`/api/stripe/*`, `SubscriptionPlans.tsx`, `/libs/stripe.ts`), the OpenAI GPT-4 assistant (`/api/ai-chat`, `AISanadChat.tsx`, `/libs/gpt.ts`), and patient self-service appointment booking. SANAD is a concierge platform with B2B/offline fee invoicing. **For current architecture and status, read `CLAUDE.md`.**

## Overview

**SANAD** is a healthcare coordination platform that connects patients, doctors (caregivers), and charitable organizations on a single platform. Patients submit medical cases, get matched with healthcare providers, track treatment progress, and access charitable support when needed.

**Target users:** Patients, Doctors/Caregivers, Charity Organizations, Admins

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14.1.4 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS 3.4.3 + DaisyUI |
| UI Components | shadcn/ui (Radix UI primitives) |
| Animation | Framer Motion 12.9.4 |
| Forms | React Hook Form 7.56.1 |
| Validation | Zod |
| Icons | Lucide React |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth |
| AI | OpenAI GPT-4 |
| Payments | Stripe |
| Email | Resend |
| Storage | AWS S3 + CloudFront CDN |
| Support Chat | Crisp (conditionally loaded) |

---

## Database Schema

### `profiles`
Linked to `auth.users`. Stores user metadata and role.

| Field | Description |
|---|---|
| `role` | `patient` \| `caregiver` \| `charity` \| `admin` |
| `full_name`, `phone`, `avatar_url` | Basic identity |
| `emirate`, `city_area`, `nationality` | Location |
| `preferred_language` | Language preference |
| `profile_completion` | Completion percentage |

### `cases`
Medical case submissions from patients.

| Field | Description |
|---|---|
| `title`, `medical_condition`, `detailed_description` | Core case info |
| `urgency_level` | Urgency classification |
| `symptom_duration`, `severity`, `pain_level`, `triggers`, `relief_factors` | Symptom data |
| `previous_diagnosis`, `current_medications`, `allergies`, `family_history` | Medical history |
| `consultation_type`, `consultation_date/time`, `language`, `method` | Preferences |
| `insurance_provider`, `policy_number`, `payment_method` | Insurance/payment |
| `status` | `pending` \| `active` \| `completed` \| `cancelled` |
| `progress`, `next_step` | Progress tracking |
| `assigned_doctor_id` | Linked caregiver |
| `case_number` | Auto-generated: `CASE-YYYY-XXXX` |

### `appointments`
Scheduled meetings between patients and caregivers.

| Field | Description |
|---|---|
| `type` | `in-person` \| `video` \| `phone` |
| `status` | `pending` \| `confirmed` \| `completed` \| `cancelled` \| `no-show` |
| `date`, `time`, `duration` | Scheduling |
| `location` / `meeting_link` | Location or video link |

### `messages`
Internal messaging between users.

| Field | Description |
|---|---|
| `sender_id`, `recipient_id` | Participants |
| `subject`, `content`, `preview` | Message content |
| `is_read`, `is_urgent` | Status flags |
| `case_id` | Linked case |

### `activity_log`
Audit trail of all user actions.

| Field | Description |
|---|---|
| `activity_type`, `title`, `description` | Action details |
| `case_id`, `appointment_id` | Related records |

### `documents`
Medical file metadata (encrypted storage via AWS S3).

| Field | Description |
|---|---|
| `type` | `lab-results` \| `imaging` \| `prescriptions` \| `other` |
| `document_date` | Date of the document |

### `providers`
Healthcare provider directory.

| Field | Description |
|---|---|
| `type` | `doctor` \| `hospital` \| `clinic` \| `lab` \| `pharmacy` |
| `specialty`, `location`, `contact` | Provider info |
| `rating`, `review_count` | Ratings |
| `insurance_accepted`, `languages` | Compatibility info |
| `is_verified` | Verification status |

**Row Level Security (RLS):** Enabled on all tables with role-based policies.

---

## App Routes

### Public Routes (`/app/(public)/`)

| Route | Description |
|---|---|
| `/` | Landing page (hero, features, services, CTAs) |
| `/how-it-works` | 5-stage patient journey breakdown |
| `/about` | About SANAD |
| `/services` | Service offerings |
| `/plans` | Subscription pricing |
| `/providers` | Public provider directory |
| `/contact` | Contact form |
| `/feedback` | User feedback form |
| `/resources` | Educational resources |
| `/insurance` | Insurance information |
| `/support` | Support page |
| `/terms`, `/tos` | Terms of Service |
| `/privacy`, `/privacy-policy` | Privacy Policy |

### Auth Routes

| Route | Description |
|---|---|
| `/register` | Patient registration (email, name, phone, password) |
| `/login` | Login with redirect parameter support |
| `/signin` | Alternative sign-in page |

### Protected Patient Routes

| Route | Description |
|---|---|
| `/dashboard` | Main dashboard (cases, appointments, messages, activity) |
| `/cases/new` | Create new case (2-step form) |
| `/cases/[id]` | View specific case details |
| `/appointments` | View all appointments |
| `/appointments/book` | Book appointment with a provider |
| `/progress` | Progress timeline and symptom tracking |
| `/case-closure` | Close case with outcome assessment and testimonial |
| `/account` | Account settings and profile |
| `/settings` | User preferences |
| `/submit-case` | Alternative case submission route |

### Admin Routes (`/admin`)

| Route | Description |
|---|---|
| `/admin` | Dashboard with stats (users, cases, providers, charities) |
| `/admin/cases` | View and manage all cases |
| `/admin/users` | Manage users |
| `/admin/providers` | Manage provider directory |
| `/admin/charity` | Manage charity organizations |

### API Routes (`/app/api`)

| Endpoint | Method | Description |
|---|---|---|
| `/api/lead` | POST | Store landing page leads |
| `/api/ai-chat` | POST | OpenAI GPT-4 chat |
| `/api/stripe/create-checkout` | POST | Create Stripe checkout session |
| `/api/stripe/create-portal` | POST | Create Stripe customer portal |
| `/api/webhook/stripe` | POST | Stripe webhook (subscription events) |
| `/api/auth/callback` | POST | Auth callback |
| `/api/admin/create-user` | POST | Admin: create new user |

### Blog Routes

| Route | Description |
|---|---|
| `/blog` | Blog listing |
| `/blog/[articleId]` | Individual article |
| `/blog/category/[categoryId]` | Category listing |
| `/blog/author/[authorId]` | Author articles |

---

## Components

### SANAD Domain Components (`/components/sanad/`)

| Component | Description |
|---|---|
| `PatientDashboard.tsx` | Main patient interface: cases, appointments, messages, activity |
| `CaseCreation.tsx` | 2-step case form: (1) medical info, (2) preferences + consent |
| `ProgressTracking.tsx` | Progress timeline, symptom tracking charts, daily log, surveys |
| `CaseClosure.tsx` | End-of-case workflow: outcomes, testimonials, referral, doc download |
| `CaregiverPortal.tsx` | Doctor interface: pending + assigned cases, appointments, messaging |
| `CharityPortal.tsx` | Charity dashboard: case browsing, filtering, support allocation, impact metrics |
| `ProviderDirectory.tsx` | Provider search with filters (specialty, location, language) and booking |
| `SubscriptionPlans.tsx` | Plan comparison + Stripe checkout integration |
| `AISanadChat.tsx` | GPT-4 powered medical assistant with conversation history |
| `QuickInquiryForm.tsx` | Embedded inquiry widget |
| `PatientRegistration.tsx` | Registration flow component |
| `SiteHeader.tsx` | Navigation header |
| `SiteFooter.tsx` | Footer |

### Landing/Marketing Components

- `Hero.tsx` — Hero section
- `FeaturesGrid.tsx`, `FeaturesAccordion.tsx` — Feature showcases
- `Pricing.tsx` — Pricing section
- `Testimonials` — Multiple testimonial variants
- `Problem.tsx` — Problem statement section
- `CTA.tsx` — Call-to-action section

### UI Primitives (`/components/ui/`)
Button, Input, Label, Textarea, Card, Badge, Progress, Slider, Dialog, Dropdown Menu, Popover, Select, Radio Group, Checkbox, Tabs, Accordion, Avatar, Separator, ScrollArea, Table, Form

---

## Features by Role

### Patient
- Registration with email verification
- Medical case submission (structured 2-step form)
- Case status tracking (`pending → active → completed`)
- Appointment booking with doctors
- Secure messaging with caregivers
- Document upload (lab results, imaging, prescriptions)
- Progress tracking with visual timeline
- Symptom monitoring and daily logging
- Case closure with outcome assessment
- Testimonial submission
- Referral program participation
- AI health assistant (GPT-4)

### Caregiver (Doctor)
- View pending cases available for self-assignment
- Accept and manage assigned cases
- Appointment scheduling with patients
- Patient communication via messaging
- Case notes and documentation
- Case status updates and progress tracking

### Charity Organization
- Browse all pending and active cases
- Filter by urgency and status
- Select cases for financial support
- Track support allocation and impact metrics

### Admin
- Dashboard with platform-wide statistics
- User management (view, create, assign roles)
- Case management (view, assign, update status)
- Provider directory management
- Analytics and reporting

---

## Third-Party Integrations

| Service | Purpose | Library |
|---|---|---|
| **Supabase** | Database (PostgreSQL), Auth, RLS, Storage | `@supabase/supabase-js` |
| **Stripe** | Subscriptions (Basic Care, Premium Care), checkout, portal | `stripe` |
| **OpenAI** | GPT-4 AI chat assistant | `openai` |
| **Resend** | Transactional email | `resend` |
| **AWS S3** | Encrypted document storage (`sanad-assets` bucket) | AWS SDK |
| **CloudFront** | CDN for assets (`assets.sanad.health`) | — |
| **Crisp** | Live support chat widget (conditionally loaded) | — |

---

## Security

- **Row Level Security (RLS):** Enabled on all Supabase tables
- **Role-Based Access Control:** `patient` | `caregiver` | `charity` | `admin`
- **Middleware-protected routes:** `/dashboard`, `/admin`, `/cases`, `/appointments`, `/progress`, `/account`, `/settings`
- **Encrypted document storage:** AWS S3 with server-side encryption
- **Auth:** Supabase Auth with email verification
- **Input validation:** Zod schemas on forms and API routes

---

## Key Config Files

| File | Purpose |
|---|---|
| `config.ts` | App config: domain, colors, subscription plans, feature flags |
| `middleware.ts` | Route protection and auth role checks |
| `tailwind.config.js` | Styling configuration |
| `tsconfig.json` | TypeScript configuration |
| `/libs/supabase/` | Supabase client, server, and admin helpers |
| `/libs/gpt.ts` | OpenAI integration |
| `/libs/stripe.ts` | Stripe integration |
| `/libs/resend.ts` | Email integration |
| `/supabase/` | SQL schema files |

---

*Last updated: 2026-06-06*
