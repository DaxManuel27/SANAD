// Verifies the WhatsApp arm of sendNotification: when a whatsappKind is passed
// and its Content SID is configured, the proactive message goes out as a Twilio
// Content Template (not free text) and is archived to the messages table.

const inserts: any[] = [];
const recipient = {
  full_name: "Sara",
  email: "sara@example.com",
  phone: "+971500000000",
  preferred_language: "en",
};

jest.mock("@/libs/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({ eq: () => ({ single: async () => ({ data: recipient }) }) }),
        };
      }
      if (table === "messages") {
        return { insert: async (row: any) => { inserts.push(row); return { error: null }; } };
      }
      if (table === "device_tokens") {
        return { select: () => ({ eq: async () => ({ data: [] }) }) };
      }
      return {};
    },
  }),
}));

// Avoid import-time side effects / network from the other channels.
jest.mock("@/libs/resend", () => ({ sendEmail: jest.fn(async () => ({})) }));
jest.mock("@/libs/push", () => ({ sendExpoPush: jest.fn(async () => ({ sent: false, reason: "no_tokens" })) }));
jest.mock("@/libs/encryption", () => ({ encryptMessage: (s: string) => s }));

import { sendNotification } from "@/libs/notify";

describe("sendNotification — WhatsApp template arm", () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    inserts.length = 0;
    process.env = { ...OLD_ENV };
    process.env.TWILIO_ACCOUNT_SID = "ACxxxx";
    process.env.TWILIO_AUTH_TOKEN = "token";
    process.env.TWILIO_WHATSAPP_FROM = "whatsapp:+14155238886";
    for (const k of Object.keys(process.env)) {
      if (k.startsWith("TWILIO_CONTENT_")) delete process.env[k];
    }
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it("sends a Content Template (not free text) when whatsappKind has a SID, and archives it", async () => {
    process.env.TWILIO_CONTENT_CASE_SUBMITTED_EN = "HXcase";
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, text: async () => "" });
    // @ts-expect-error - inject mock fetch
    global.fetch = fetchMock;

    const result = await sendNotification({
      recipientId: "patient-1",
      subject: "Case received",
      content: "Your case was received.",
      whatsappKind: "case_submitted",
      channels: ["whatsapp"],
    });

    expect(result.whatsapp).toBe(true);
    const params = new URLSearchParams(fetchMock.mock.calls[0][1].body);
    expect(params.get("ContentSid")).toBe("HXcase");
    expect(params.get("Body")).toBeNull();

    // The delivered WhatsApp message is archived for the audit trail.
    const archived = inserts.find((r) => r.channel === "whatsapp");
    expect(archived).toBeTruthy();
    expect(archived.user_id).toBe("patient-1");
  });

  it("falls back to free text when no whatsappKind is given", async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, text: async () => "" });
    // @ts-expect-error - inject mock fetch
    global.fetch = fetchMock;

    await sendNotification({
      recipientId: "patient-1",
      subject: "Hello",
      content: "In-window reply.",
      channels: ["whatsapp"],
    });

    const params = new URLSearchParams(fetchMock.mock.calls[0][1].body);
    expect(params.get("ContentSid")).toBeNull();
    expect(params.get("Body")).toContain("In-window reply.");
  });
});
