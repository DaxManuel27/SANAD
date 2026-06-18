# SANAD Execution Prompt

You are continuing development of SANAD, a UAE medical concierge platform built with Next.js 14, TypeScript, Tailwind, Supabase, and AWS S3. The full context is in CLAUDE.md. Overall completion is ~63%. Execute all remaining phases autonomously in this order:

## Rules
- Do not stop to ask questions
- If a step is blocked, log the issue to errors.log and continue to the next
- Run `npm run build` after every phase to catch errors before moving on
- Commit after each phase with a descriptive message

## Execution Order

### Phase A — Demo Polish
- A.1: Add Profile tab to CaregiverPortal.tsx + caregiver/update-profile API route. Wire CaregiverVerifyToggle.tsx into admin/users/page.tsx
- A.2: Import PrintButton into app/cases/[id]/page.tsx. Add print:hidden to nav/sidebars
- A.3: Add Share button to case detail (copy link, email summary, WhatsApp share)
- A.4: Add EN|AR toggle to SiteHeader.tsx that sets locale cookie
- A.5: Add support widget (Crisp or minimal ticket form)

### Phase B — Arabic / RTL
- B.1: Wrap app/layout.tsx with NextIntlClientProvider; set dir=rtl when locale=ar
- B.2: Replace hardcoded English strings with useTranslations() in all portal components. Expand en.json and ar.json
- B.3: Add rtl: Tailwind utilities across all components; flip directional icons

### Phase C — BUPA / Chronic Disease
- C.1: Add is_abnormal + escalation_triggered_at to lab_schedules. Build mark-abnormal API. Add "Mark Abnormal" button in NursePortal and alert tab in CaseManagerPortal
- C.2: Add icd_category, icd_code, case_category to cases table. Replace free-text condition field in CaseCreation with ICD-11 dropdown (all 22 categories). Add filters to admin cases and reports pages
- C.3: Add "Schedule Call" modal to CaseManagerPortal creating follow_ups record
- C.4: Add target_hours + actual_completed_at to case_sla_events. Show live SLA countdown in CM portal (green/amber/red). Add SLA compliance report to admin/reports
- C.5: Add repeat_interval_days + next_due_date to prescriptions. Add repeat Rx due queue to NursePortal. Update cron to notify 7 days before due
- C.6: Create prescription_deliveries table. Build delivery API. Add delivery status to NursePortal and PatientDashboard
- C.7: Create external_reviewers table. Add "Assign External Reviewer" action in admin case detail. Add external_committee review_type to case_reviews

### Phase D — Partner Portal Maturity
- D.1: Create charity_preferences table. Add Preferences tab to CharityPortal
- D.2: Build public insurance-register page and approval flow in admin
- D.3: Add insurer_decision to cases. Add Approve/Reject to InsurancePortal
- D.4: Add Reports tab to CharityPortal with fund disbursement table and CSV export
- D.5: Add specialties[], location_emirate, is_international to providers. Filter caregiver assignment by ICD + emirate match
- D.6: Add Reports tab to CaregiverPortal with case history and financials CSV export
- D.7: Add sponsor_name + sponsor_type to charity_support. Update admin matching UI and reports breakdown
- D.8: Fix charity portal agreement tab to display SANAD financial controller language

### Phase E — Feedback
- E.1: Create case_feedback table. Build feedback page at cases/[id]/feedback. Show rating CTA on completed cases. Add avg ratings to admin caregiver report
- E.2: Build cases/[id]/reopen API. Add "Request Re-review" button on completed low-rated cases
- E.3: Add "Schedule Follow-up" action in admin. Update cron for satisfaction follow-up reminders

### Phase F — Mobile & Responsive
- Build Expo screens in /apps/mobile/: Auth, Dashboard, Case Detail, New Case, Chat, Documents, Profile, Notifications
- Audit all web portals for mobile breakpoint correctness

### Phase G — WhatsApp & Rich Media
- G.1: Build libs/whatsapp.ts wrapper. Build notifications/whatsapp API route
- G.2: Update cron to send WhatsApp for all SLA milestones and reminders
- G.3: Add voice recording (MediaRecorder) and video upload to CaseChat.tsx with inline players
- G.4: Document encryption posture; add privacy disclaimer to chat UI

## Done
When all phases complete, run a final `npm run build`, fix any remaining errors, and write a completion summary to DONE.md.
