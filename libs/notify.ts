// Unified notification fan-out (SANADEE BUPA flowchart: the system notifies
// patients at every SLA milestone; TVCD: all communication messages are saved
// and archived for future reference).
//
// SERVER-ONLY: uses the Supabase service-role client. Client components must
// go through POST /api/notify instead of importing this module.

import { createAdminClient } from "@/libs/supabase/admin";
import { sendWhatsApp } from "@/libs/whatsapp";
import { resolveWhatsAppTemplate, type WhatsAppKind } from "@/libs/whatsapp-templates";
import { sendExpoPush } from "@/libs/push";
import { encryptMessage } from "@/libs/encryption";

export type NotifyChannel = "in_app" | "whatsapp" | "push";

export interface NotifyOptions {
  recipientId: string;
  subject: string;
  /** Plain-text body. Used for in-app, WhatsApp, and push. */
  content: string;
  relatedCaseId?: string;
  isUrgent?: boolean;
  fromName?: string;
  fromUserId?: string;
  /** Defaults to all channels. */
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
  whatsapp: boolean;
  whatsappReason?: string;
  push: boolean;
  pushReason?: string;
}

/**
 * Fan a notification out to in-app messages, WhatsApp, and push. A failure on
 * one channel never blocks the others; per-channel results are returned for
 * logging.
 */
export async function sendNotification(opts: NotifyOptions): Promise<NotifyResult> {
  const channels = opts.channels ?? ["in_app", "whatsapp", "push"];
  const result: NotifyResult = { inApp: false, whatsapp: false, push: false };

  const supabase = createAdminClient();
  const { data: recipient } = await supabase
    .from("profiles")
    .select("full_name, phone, preferred_language")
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
