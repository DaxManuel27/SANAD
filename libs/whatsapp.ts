// WhatsApp transport via Twilio (SANADEE BUPA flowchart: system sends a
// text message/WhatsApp to the patient's registered mobile number).
//
// Targets the Twilio Messages REST API
// (api.twilio.com/2010-04-01/Accounts/<sid>/Messages.json). Until
// TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_WHATSAPP_FROM are set this
// is a no-op: callers receive { sent: false, reason: "not_configured" } and
// fall back to in-app + email.
//
// Transport specifics: Basic auth (base64 of AccountSid:AuthToken), an
// application/x-www-form-urlencoded body, and the `whatsapp:` channel prefix on
// both To and From numbers.
//
// Two message modes:
//   • free-form text (`body`) — only valid INSIDE the 24h customer-service
//     window (i.e. after the patient messages first).
//   • Content Template (`template`) — REQUIRED for business-initiated /
//     proactive messages (the SLA notifications). Uses an approved Twilio
//     Content SID (HX…) + numbered ContentVariables.

export interface WhatsAppResult {
  sent: boolean;
  reason?: string;
}

export interface WhatsAppTemplate {
  contentSid: string; // approved Twilio Content SID, e.g. "HXxxxxxxxx"
  variables?: Record<string, string>; // ContentVariables, keyed "1", "2", ...
}

export async function sendWhatsApp({
  to,
  body,
  template,
}: {
  to: string; // E.164 phone number, e.g. +9715xxxxxxx
  body?: string;
  template?: WhatsAppTemplate;
}): Promise<WhatsAppResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;

  if (!accountSid || !authToken || !from) {
    return { sent: false, reason: "not_configured" };
  }
  if (!to) {
    return { sent: false, reason: "no_phone_number" };
  }
  if (!template && !body) {
    return { sent: false, reason: "no_content" };
  }

  // Twilio addresses WhatsApp numbers with a `whatsapp:` channel prefix.
  const sanitizedTo = to.replace(/[^+\d]/g, "");
  const params = new URLSearchParams();
  params.set("To", `whatsapp:${sanitizedTo}`);
  params.set("From", from.startsWith("whatsapp:") ? from : `whatsapp:${from}`);
  if (template) {
    // Content Template (proactive / business-initiated).
    params.set("ContentSid", template.contentSid);
    if (template.variables && Object.keys(template.variables).length) {
      params.set("ContentVariables", JSON.stringify(template.variables));
    }
  } else {
    // Free-form text (in-window only).
    params.set("Body", body as string);
  }

  try {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      }
    );

    if (!res.ok) {
      const detail = await res.text();
      console.error("WhatsApp send failed:", res.status, detail);
      return { sent: false, reason: `api_error_${res.status}` };
    }

    return { sent: true };
  } catch (err: any) {
    console.error("WhatsApp send error:", err);
    return { sent: false, reason: "network_error" };
  }
}
