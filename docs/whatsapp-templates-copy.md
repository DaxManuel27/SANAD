# WhatsApp Content Template Copy (EN + AR)

The literal message bodies to paste into **Twilio → Messaging → Content Template
Builder**, one English and one Arabic template per kind. After each is approved
for WhatsApp, Twilio gives a **Content SID** (`HX…`) — set it on the matching env
var (`TWILIO_CONTENT_<KIND>_EN` / `_AR`) in Vercel and `.env.local`.

> ⚠️ **Arabic must be clinically reviewed before submission.** The Arabic below
> is a working draft (machine-assisted), not signed off. A clinician should
> confirm terminology before these go to Twilio for approval.

## Rules (must match the code)
- Variable order is fixed by `build()` in `libs/whatsapp-templates.ts`:
  **`{{1}}` = patient full name**, **`{{2}}` = detail** (case title / snippet).
- Kinds that only use `{{1}}`: `case_submitted`, `nurse_contact`, `satisfaction`.
- Kinds that use `{{1}}` **and** `{{2}}`: `cm_contact`, `lab_result`, `lab_due`,
  `repeat_rx`. Do not add variables the code doesn't supply, or the send fails.
- Category: all are **Utility** templates (transactional, not marketing).
- Keep an opt-out line per WhatsApp policy where your sender requires it.

---

## 1. `case_submitted` — env `TWILIO_CONTENT_CASE_SUBMITTED_{EN,AR}`
Vars: `{{1}}` name.

**EN**
> Hello {{1}}, SANAD has received your case. A SANAD nurse will contact you
> within 24 hours. You can track progress anytime in the SANAD app.

**AR**
> مرحباً {{1}}، لقد استلمت سند حالتك. سيتواصل معك ممرض من سند خلال 24 ساعة.
> يمكنك متابعة الحالة في أي وقت عبر تطبيق سند.

## 2. `nurse_contact` — env `TWILIO_CONTENT_NURSE_CONTACT_{EN,AR}`
Vars: `{{1}}` name.

**EN**
> Hello {{1}}, a SANAD nurse has been assigned to your case and will reach out
> shortly to confirm your details and documents.

**AR**
> مرحباً {{1}}، تم تعيين ممرض من سند لحالتك وسيتواصل معك قريباً لتأكيد بياناتك
> ومستنداتك.

## 3. `cm_contact` — env `TWILIO_CONTENT_CM_CONTACT_{EN,AR}`
Vars: `{{1}}` name, `{{2}}` detail (next step / guidance summary).

**EN**
> Hello {{1}}, your SANAD case manager has an update on your case: {{2}}.
> They will call you to discuss the next steps.

**AR**
> مرحباً {{1}}، لدى مدير حالتك في سند تحديث بخصوص حالتك: {{2}}.
> سيتصل بك لمناقشة الخطوات التالية.

## 4. `lab_result` — env `TWILIO_CONTENT_LAB_RESULT_{EN,AR}`
Vars: `{{1}}` name, `{{2}}` detail (result summary / test name).

**EN**
> Hello {{1}}, your lab results are ready: {{2}}. Your SANAD care team will
> contact you to review them.

**AR**
> مرحباً {{1}}، نتائج فحوصاتك المخبرية جاهزة: {{2}}. سيتواصل معك فريق الرعاية في
> سند لمراجعتها.

## 5. `lab_due` — env `TWILIO_CONTENT_LAB_DUE_{EN,AR}`
Vars: `{{1}}` name, `{{2}}` detail (test name / due date).

**EN**
> Hello {{1}}, this is a reminder that your lab test is due: {{2}}. Please
> arrange your test with SANAD to keep your care on track.

**AR**
> مرحباً {{1}}، نذكّرك بأن موعد فحصك المخبري قد حان: {{2}}. يرجى ترتيب الفحص مع
> سند للحفاظ على استمرارية رعايتك.

## 6. `repeat_rx` — env `TWILIO_CONTENT_REPEAT_RX_{EN,AR}`
Vars: `{{1}}` name, `{{2}}` detail (medication / refill info).

**EN**
> Hello {{1}}, your repeat prescription is due: {{2}}. SANAD will arrange your
> refill and free home delivery. Reply to confirm your address.

**AR**
> مرحباً {{1}}، حان موعد تجديد وصفتك الطبية: {{2}}. ستقوم سند بترتيب التجديد
> والتوصيل المجاني إلى المنزل. يرجى الرد لتأكيد عنوانك.

## 7. `satisfaction` — env `TWILIO_CONTENT_SATISFACTION_{EN,AR}`
Vars: `{{1}}` name.

**EN**
> Hello {{1}}, your SANAD case is now complete. We'd love your feedback — please
> rate your experience in the SANAD app. Thank you for trusting SANAD.

**AR**
> مرحباً {{1}}، تم إغلاق حالتك في سند. يسعدنا معرفة رأيك — يرجى تقييم تجربتك عبر
> تطبيق سند. شكراً لثقتك بسند.

---

## After approval — set these env vars
```env
TWILIO_CONTENT_CASE_SUBMITTED_EN=HX...
TWILIO_CONTENT_CASE_SUBMITTED_AR=HX...
TWILIO_CONTENT_NURSE_CONTACT_EN=HX...
TWILIO_CONTENT_NURSE_CONTACT_AR=HX...
TWILIO_CONTENT_CM_CONTACT_EN=HX...
TWILIO_CONTENT_CM_CONTACT_AR=HX...
TWILIO_CONTENT_LAB_RESULT_EN=HX...
TWILIO_CONTENT_LAB_RESULT_AR=HX...
TWILIO_CONTENT_LAB_DUE_EN=HX...
TWILIO_CONTENT_LAB_DUE_AR=HX...
TWILIO_CONTENT_REPEAT_RX_EN=HX...
TWILIO_CONTENT_REPEAT_RX_AR=HX...
TWILIO_CONTENT_SATISFACTION_EN=HX...
TWILIO_CONTENT_SATISFACTION_AR=HX...
```
Then redeploy. See `docs/whatsapp-activation.md` for the end-to-end activation +
smoke test, and `libs/whatsapp-templates.ts` for the authoritative variable map.
