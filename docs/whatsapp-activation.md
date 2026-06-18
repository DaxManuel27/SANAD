# WhatsApp Activation Guide

WhatsApp is **code-complete but dormant**. Every system notification already fans out through
`sendNotification()` (`libs/notify.ts`), which calls `sendWhatsApp()` (`libs/whatsapp.ts`). With no
credentials set, the WhatsApp arm is a clean no-op (`{ sent: false, reason: "not_configured" }`) and
**in-app + email still deliver**. Setting the two env vars below is all that's needed to switch it on —
no code changes.

This is the BUPA-flowchart requirement: the system texts/WhatsApps the patient at each SLA milestone.

## How it works today

- `libs/whatsapp.ts` targets the **Meta WhatsApp Cloud API** (`graph.facebook.com/v19.0/<phoneNumberId>/messages`).
- `sendNotification()` sends in-app + email + WhatsApp; a failure on any one channel never blocks the others.
- Delivered WhatsApp messages are archived to the `messages` table (`channel = 'whatsapp'`) for the TVCD audit trail.
- All proactive sends route through the daily cron at `app/api/cron/reminders/route.ts` (5 call sites) plus
  event-driven notifications (case submission, nurse/CM assignment, abnormal labs, etc.).

## Steps to go live

1. **Create a Meta WhatsApp Business account** (or use Twilio's WhatsApp API — if Twilio, swap the
   `fetch` target and auth header in `libs/whatsapp.ts`; the function signature stays the same).
2. **Get a permanent access token** and the **Phone Number ID** from the Meta App dashboard.
3. **Register message templates** with Meta and wait for approval. The flows that send proactively are:
   - Case submission confirmation
   - Nurse-assigned / first-contact (24hr SLA)
   - Case Manager first contact (24–48hr SLA) and guidance (72–96hr SLA)
   - Lab result ready / abnormal-lab alert
   - Repeat-prescription reminder (BUPA 2-month cycle)
   - Satisfaction follow-up after case closure

   > Note: free-form text is only allowed inside the 24-hour customer-service window. Proactive
   > (business-initiated) messages **must** use an approved template. If you keep the current plain-text
   > `type: "text"` payload, restrict sends to within-window replies; otherwise switch the payload in
   > `sendWhatsApp()` to `type: "template"` with the approved template name + variables.
4. **Set the env vars** (Vercel project settings + local `.env.local`):
   ```env
   WHATSAPP_API_KEY=<permanent access token>
   WHATSAPP_PHONE_NUMBER_ID=<phone number id>
   ```
5. **Redeploy.** The WhatsApp channel activates automatically.

## Smoke test

1. Ensure a test patient profile has a valid E.164 `phone` (e.g. `+9715XXXXXXXX`).
2. Trigger a notification (submit a case, or hit the reminders cron with the `CRON_SECRET`).
3. Confirm: the patient receives the WhatsApp message **and** a row appears in `messages` with
   `channel = 'whatsapp'`.
4. Confirm the in-app message + email still arrive (multi-channel, not either/or).

## Rollback

Unset `WHATSAPP_API_KEY` / `WHATSAPP_PHONE_NUMBER_ID` and redeploy — the system reverts to the dormant
no-op path with email + in-app intact.
