import { resolveWhatsAppTemplate } from "@/libs/whatsapp-templates";

describe("resolveWhatsAppTemplate", () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    process.env = { ...OLD_ENV };
    // Clear any Content SIDs that might leak in from the real .env.
    for (const k of Object.keys(process.env)) {
      if (k.startsWith("TWILIO_CONTENT_")) delete process.env[k];
    }
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it("returns null when no kind is given", () => {
    expect(resolveWhatsAppTemplate(undefined, { fullName: "Sara" }, "en")).toBeNull();
  });

  it("returns null when the kind's Content SID env var is unset", () => {
    expect(resolveWhatsAppTemplate("case_submitted", { fullName: "Sara" }, "en")).toBeNull();
  });

  it("resolves the SID + variables when the env var is set", () => {
    process.env.TWILIO_CONTENT_CASE_SUBMITTED_EN = "HXcase";
    const t = resolveWhatsAppTemplate("case_submitted", { fullName: "Sara" }, "en");
    expect(t).toEqual({ contentSid: "HXcase", variables: { "1": "Sara" } });
  });

  it("builds name + detail variables for two-variable kinds", () => {
    process.env.TWILIO_CONTENT_CM_CONTACT_EN = "HXcm";
    const t = resolveWhatsAppTemplate("cm_contact", { fullName: "Sara", detail: "Case #12" }, "en");
    expect(t).toEqual({ contentSid: "HXcm", variables: { "1": "Sara", "2": "Case #12" } });
  });

  it("prefers the _AR SID for locale=ar", () => {
    process.env.TWILIO_CONTENT_SATISFACTION_EN = "HXsat_en";
    process.env.TWILIO_CONTENT_SATISFACTION_AR = "HXsat_ar";
    const t = resolveWhatsAppTemplate("satisfaction", { fullName: "Sara" }, "ar");
    expect(t?.contentSid).toBe("HXsat_ar");
  });

  it("falls back to the _EN SID when the _AR one is unset", () => {
    process.env.TWILIO_CONTENT_SATISFACTION_EN = "HXsat_en";
    const t = resolveWhatsAppTemplate("satisfaction", { fullName: "Sara" }, "ar");
    expect(t?.contentSid).toBe("HXsat_en");
  });

  it("falls back to a default name when fullName is missing", () => {
    process.env.TWILIO_CONTENT_NURSE_CONTACT_EN = "HXnurse";
    const t = resolveWhatsAppTemplate("nurse_contact", {}, "en");
    expect(t?.variables).toEqual({ "1": "Patient" });
  });

  it("resolves the new lab_due kind", () => {
    process.env.TWILIO_CONTENT_LAB_DUE_EN = "HXlabdue";
    const t = resolveWhatsAppTemplate("lab_due", { fullName: "Sara", detail: "HbA1c" }, "en");
    expect(t).toEqual({ contentSid: "HXlabdue", variables: { "1": "Sara", "2": "HbA1c" } });
  });
});
