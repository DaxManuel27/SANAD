// WhatsApp Business API transport (SANADEE BUPA flowchart: system sends a
// text message/WhatsApp to the patient's registered mobile number).
//
// The interface is shaped for the Meta WhatsApp Cloud API so that a real
// implementation can drop in once the client provisions a WhatsApp Business
// account. Until WHATSAPP_API_KEY and WHATSAPP_PHONE_NUMBER_ID are set this
// is a no-op: callers receive { sent: false, reason: "not_configured" } and
// fall back to in-app + email delivery.

export interface WhatsAppResult {
  sent: boolean;
  reason?: string;
}

export async function sendWhatsApp({
  to,
  body,
}: {
  to: string; // E.164 phone number, e.g. +9715xxxxxxx
  body: string;
}): Promise<WhatsAppResult> {
  const apiKey = process.env.WHATSAPP_API_KEY;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!apiKey || !phoneNumberId) {
    return { sent: false, reason: "not_configured" };
  }

  if (!to) {
    return { sent: false, reason: "no_phone_number" };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: to.replace(/[^+\d]/g, ""),
          type: "text",
          text: { body },
        }),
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
