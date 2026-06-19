# WhatsApp Activation Guide (Twilio)

WhatsApp is **code-complete but dormant**. Every system notification already fans out through
`sendNotification()` (`libs/notify.ts`), which calls `sendWhatsApp()` (`libs/whatsapp.ts`). With no
credentials set, the WhatsApp arm is a clean no-op (`{ sent: false, reason: "not_configured" }`) and
**in-app + email still deliver**. Setting the Twilio env vars below switches it on — no code changes.

This is the BUPA-flowchart requirement: the system texts/WhatsApps the patient at each SLA milestone.

## How it works today

- `libs/whatsapp.ts` targets the **Twilio Messages API**
  (`api.twilio.com/2010-04-01/Accounts/<AccountSid>/Messages.json`): Basic auth, a form-encoded body,
  and the `whatsapp:` channel prefix on the To/From numbers.
- Proactive (business-initiated) messages use approved **Twilio Content Templates**, referenced by a
  **Content SID** (`HX…`) plus numbered `ContentVariables`. `libs/whatsapp-templates.ts` maps each
  notification "kind" to its Content SID (read from env) and builds the variables.
- `sendNotification()` sends in-app + email + WhatsApp; a failure on any one channel never blocks the others.
- Delivered WhatsApp messages are archived to the `messages` table (`channel = 'whatsapp'`) for the TVCD audit trail.
- All proactive sends route through the daily cron at `app/api/cron/reminders/route.ts` plus event-driven
  notifications (case submission, nurse/CM assignment, abnormal labs, etc.).

## Steps to go live

1. **Create a Twilio account** and set up a **WhatsApp sender**. For testing, join the Twilio WhatsApp
   **Sandbox** (Console → Messaging → Try it out → Send a WhatsApp message). For production, register an
   approved WhatsApp sender (your own number, via Twilio's WhatsApp onboarding).
2. **Grab your credentials** from the Twilio Console: `Account SID` and `Auth Token`, plus the WhatsApp
   sender number for `TWILIO_WHATSAPP_FROM` (format `whatsapp:+<E.164>`; the sandbox number is
   `whatsapp:+14155238886`).
3. **Create Content Templates** in the Twilio Console (Messaging → Content Template Builder) for each
   proactive flow, and submit them for WhatsApp approval. Each approved template has a **Content SID** (`HX…`):
   - Case submission confirmation → `TWILIO_CONTENT_CASE_SUBMITTED_*`
   - Nurse-assigned / first-contact (24hr SLA) → `TWILIO_CONTENT_NURSE_CONTACT_*`
   - Case Manager first contact / guidance (24–48hr / 72–96hr SLA) → `TWILIO_CONTENT_CM_CONTACT_*`
   - Lab result ready / abnormal-lab alert → `TWILIO_CONTENT_LAB_RESULT_*`
   - Upcoming lab test reminder → `TWILIO_CONTENT_LAB_DUE_*`
   - Repeat-prescription reminder (BUPA 2-month cycle) → `TWILIO_CONTENT_REPEAT_RX_*`
   - Satisfaction follow-up after case closure → `TWILIO_CONTENT_SATISFACTION_*`

   Create an English and an Arabic template per flow and set the `_EN` / `_AR` env var to each SID. Confirm
   the body variable order matches `build()` in `libs/whatsapp-templates.ts` (`{{1}}` = patient name, `{{2}}` = detail).

   > Note: free-form text is only allowed inside the 24-hour customer-service window. Proactive
   > (business-initiated) messages **must** use an approved Content Template. A kind with no Content SID set
   > falls back to email/in-app (never an unapproved free-text send).
4. **Set the env vars** (Vercel project settings + local `.env.local`):
   ```env
   TWILIO_ACCOUNT_SID=ACxxxxxxxx
   TWILIO_AUTH_TOKEN=xxxxxxxx
   TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
   TWILIO_CONTENT_CASE_SUBMITTED_EN=HX...
   TWILIO_CONTENT_CASE_SUBMITTED_AR=HX...
   # ... and the remaining _EN / _AR Content SIDs (see .env.local)
   ```
5. **Redeploy.** The WhatsApp channel activates automatically.

## Smoke test

1. In the Twilio Sandbox, **join from your test phone** (send the join code to the sandbox number).
2. Ensure that test patient profile has a valid E.164 `phone` (e.g. `+9715XXXXXXXX`).
3. Trigger a notification (submit a case, or hit the reminders cron with the `CRON_SECRET`).
4. Confirm: the patient receives the WhatsApp message **and** a row appears in `messages` with
   `channel = 'whatsapp'`.
5. Confirm the in-app message + email still arrive (multi-channel, not either/or).

## Rollback

Unset `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_WHATSAPP_FROM` and redeploy — the system reverts
to the dormant no-op path with email + in-app intact.
