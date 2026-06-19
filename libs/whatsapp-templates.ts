// WhatsApp template registry — single source of truth mapping each proactive
// notification "kind" to its approved Twilio Content Template + ordered body
// variables.
//
// CONFIG-DRIVEN: the Content SIDs are read from environment variables (they are
// account-specific and must not be committed). To go live:
//   1. Create these templates as Content Templates in the Twilio Console and get
//      them approved for WhatsApp; each yields a Content SID (HXxxxxxxxx).
//   2. Set the matching env var per kind + language (see names below), e.g.
//      TWILIO_CONTENT_CASE_SUBMITTED_EN / _AR.
//   3. Pass `whatsappKind` on the relevant sendNotification() calls (see
//      docs/whatsapp-activation.md for the call-site list).
//
// Until a kind has its Content SID env var set, resolveWhatsAppTemplate returns
// null and the notify layer falls back to free-text (in-window) / email / in-app.
// Nothing here runs until the Twilio creds (libs/whatsapp.ts) exist.

import type { WhatsAppTemplate } from "@/libs/whatsapp";

export type WhatsAppKind =
  | "case_submitted" // case received, nurse will reach out within 24h
  | "nurse_contact" // nurse has made first contact (24h SLA)
  | "cm_contact" // case manager first call / guidance (24-48h / 72-96h SLA)
  | "lab_result" // lab result ready / abnormal-lab alert
  | "lab_due" // upcoming lab test reminder (distinct from lab_result)
  | "repeat_rx" // repeat prescription due (BUPA 2-month cycle)
  | "satisfaction"; // post-closure satisfaction follow-up

export interface TemplateContext {
  /** Recipient display name → usually {{1}}. */
  fullName?: string | null;
  /** A short detail (case title, message snippet, etc.) → usually {{2}}. */
  detail?: string | null;
}

interface TemplateDef {
  /** Env var prefix; the resolver appends _EN / _AR for the Content SID. */
  envPrefix: string;
  /** Ordered Twilio ContentVariables, keyed "1", "2", ... */
  build: (ctx: TemplateContext) => Record<string, string>;
}

// Map app locale → Twilio Content SID language suffix. Each language is a
// separately-approved Content Template (its own SID), so we pick the SID by
// suffix rather than passing a language code to the API.
function langSuffix(locale?: string | null): "EN" | "AR" {
  return locale === "ar" ? "AR" : "EN";
}

const REGISTRY: Record<WhatsAppKind, TemplateDef> = {
  case_submitted: {
    envPrefix: "TWILIO_CONTENT_CASE_SUBMITTED",
    build: (c) => ({ "1": c.fullName || "Patient" }),
  },
  nurse_contact: {
    envPrefix: "TWILIO_CONTENT_NURSE_CONTACT",
    build: (c) => ({ "1": c.fullName || "Patient" }),
  },
  cm_contact: {
    envPrefix: "TWILIO_CONTENT_CM_CONTACT",
    build: (c) => ({ "1": c.fullName || "Patient", "2": c.detail || "" }),
  },
  lab_result: {
    envPrefix: "TWILIO_CONTENT_LAB_RESULT",
    build: (c) => ({ "1": c.fullName || "Patient", "2": c.detail || "" }),
  },
  lab_due: {
    envPrefix: "TWILIO_CONTENT_LAB_DUE",
    build: (c) => ({ "1": c.fullName || "Patient", "2": c.detail || "" }),
  },
  repeat_rx: {
    envPrefix: "TWILIO_CONTENT_REPEAT_RX",
    build: (c) => ({ "1": c.fullName || "Patient", "2": c.detail || "" }),
  },
  satisfaction: {
    envPrefix: "TWILIO_CONTENT_SATISFACTION",
    build: (c) => ({ "1": c.fullName || "Patient" }),
  },
};

/**
 * Resolve a notification kind to a concrete WhatsApp template payload.
 * Returns null for an unknown kind, or when the Content SID env var for the
 * requested locale is unset — so the caller falls back to free-text/email/in-app.
 */
export function resolveWhatsAppTemplate(
  kind: WhatsAppKind | undefined,
  ctx: TemplateContext,
  locale?: string | null
): WhatsAppTemplate | null {
  if (!kind) return null;
  const def = REGISTRY[kind];
  if (!def) return null;

  // Prefer the requested locale's SID; fall back to EN if that one is unset.
  const contentSid =
    process.env[`${def.envPrefix}_${langSuffix(locale)}`] ||
    process.env[`${def.envPrefix}_EN`];
  if (!contentSid) return null;

  return {
    contentSid,
    variables: def.build(ctx),
  };
}
