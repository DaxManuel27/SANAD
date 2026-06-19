// Unified notification fan-out (SANADEE BUPA flowchart: the system notifies
// patients at every SLA milestone; TVCD: all communication messages are saved
// and archived for future reference).
//
// SERVER-ONLY: uses the Supabase service-role client. Client components must
// go through POST /api/notify instead of importing this module.

import { createAdminClient } from "@/libs/supabase/admin";
import { sendEmail } from "@/libs/resend";
import { sendWhatsApp } from "@/libs/whatsapp";
import { resolveWhatsAppTemplate, type WhatsAppKind } from "@/libs/whatsapp-templates";
import { sendExpoPush } from "@/libs/push";
import { encryptMessage } from "@/libs/encryption";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://sanad.health";

export type NotifyChannel = "in_app" | "email" | "whatsapp" | "push";

export interface NotifyOptions {
  recipientId: string;
  subject: string;
  /** Plain-text body. Used for in-app, WhatsApp, and the email text part. */
  content: string;
  /** Optional rich HTML rows for the email body; defaults to the content text. */
  emailHtml?: string;
  relatedCaseId?: string;
  isUrgent?: boolean;
  fromName?: string;
  fromUserId?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  /** Defaults to all three channels. */
  channels?: NotifyChannel[];
  /**
   * For proactive WhatsApp: the Content-Template kind to send (business-
   * initiated Twilio messages require an approved Content Template, not free
   * text). When set, WhatsApp uses the mapped template; otherwise it falls back
   * to the free-text `content` (valid only inside the 24h reply window). See
   * libs/whatsapp-templates.ts.
   */
  whatsappKind?: WhatsAppKind;
  /** Optional short detail passed as a template variable (e.g. case title). */
  whatsappDetail?: string;
}

export interface NotifyResult {
  inApp: boolean;
  email: boolean;
  whatsapp: boolean;
  whatsappReason?: string;
  push: boolean;
  pushReason?: string;
}

/** Shared branded email shell used by every system email. */
export function renderEmail({
  greetingName,
  bodyHtml,
  ctaLabel = "View My Dashboard",
  ctaUrl = `${SITE_URL}/dashboard`,
}: {
  greetingName: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}) {
  return `
    <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #1e293b;">Hello ${greetingName},</h2>
      ${bodyHtml}
      <p style="margin-top: 24px;">
        <a href="${ctaUrl}"
           style="background: #2563eb; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-weight: 600;">
          ${ctaLabel}
        </a>
      </p>
      <p style="color: #94a3b8; font-size: 12px; margin-top: 32px;">SANAD Health · UAE</p>
    </div>
  `;
}

/**
 * Fan a notification out to in-app messages, email, and WhatsApp (stubbed
 * until credentials are configured). A failure on one channel never blocks
 * the others; per-channel results are returned for logging.
 */
export async function sendNotification(opts: NotifyOptions): Promise<NotifyResult> {
  const channels = opts.channels ?? ["in_app", "email", "whatsapp", "push"];
  const result: NotifyResult = { inApp: false, email: false, whatsapp: false, push: false };

  const supabase = createAdminClient();
  const { data: recipient } = await supabase
    .from("profiles")
    .select("full_name, email, phone, preferred_language")
    .eq("id", opts.recipientId)
    .single();

  if (!recipient) {
    console.error(`sendNotification: recipient ${opts.recipientId} not found`);
    return result;
  }

  const fromName = opts.fromName || "SANAD Care Team";

  if (channels.includes("in_app")) {
    const { error } = await supabase.from("messages").insert({
      user_id: opts.recipientId,
      from_user_id: opts.fromUserId ?? null,
      from_name: fromName,
      subject: opts.subject,
      content: encryptMessage(opts.content),
      is_urgent: opts.isUrgent ?? false,
      related_case_id: opts.relatedCaseId ?? null,
      channel: "in_app",
    });
    if (error) console.error("sendNotification in_app error:", error.message);
    else result.inApp = true;
  }

  if (channels.includes("email") && recipient.email) {
    try {
      await sendEmail({
        to: recipient.email,
        subject: opts.subject,
        text: opts.content,
        html: renderEmail({
          greetingName: recipient.full_name || "Patient",
          bodyHtml: opts.emailHtml || `<p>${opts.content.replace(/\n/g, "<br/>")}</p>`,
          ctaLabel: opts.ctaLabel,
          ctaUrl: opts.ctaUrl,
        }),
      });
      result.email = true;
    } catch (err: any) {
      console.error("sendNotification email error:", err?.message || err);
    }
  }

  if (channels.includes("whatsapp")) {
    // Proactive (business-initiated) messages must use an approved Twilio
    // Content Template; fall back to free text only when no kind is mapped or
    // its Content SID is unset (in-window replies).
    const template = resolveWhatsAppTemplate(
      opts.whatsappKind,
      { fullName: recipient.full_name, detail: opts.whatsappDetail ?? opts.subject },
      recipient.preferred_language
    );
    const wa = await sendWhatsApp({
      to: recipient.phone || "",
      ...(template ? { template } : { body: `${opts.subject}\n\n${opts.content}` }),
    });
    result.whatsapp = wa.sent;
    result.whatsappReason = wa.reason;
    // Archive delivered WhatsApp messages for the audit trail (TVCD).
    if (wa.sent) {
      await supabase.from("messages").insert({
        user_id: opts.recipientId,
        from_user_id: opts.fromUserId ?? null,
        from_name: fromName,
        subject: opts.subject,
        content: encryptMessage(opts.content),
        is_urgent: opts.isUrgent ?? false,
        related_case_id: opts.relatedCaseId ?? null,
        is_read: true,
        channel: "whatsapp",
      });
    }
  }

  if (channels.includes("push")) {
    const { data: tokenRows } = await supabase
      .from("device_tokens")
      .select("expo_token")
      .eq("user_id", opts.recipientId);
    const tokens = (tokenRows ?? []).map((t) => t.expo_token).filter(Boolean);
    const push = await sendExpoPush({
      tokens,
      title: opts.subject,
      body: opts.content,
      // Deep link target for the mobile tap handler (sanad://cases/<id>).
      data: opts.relatedCaseId ? { caseId: opts.relatedCaseId } : {},
    });
    result.push = push.sent;
    result.pushReason = push.reason;
  }

  return result;
}
