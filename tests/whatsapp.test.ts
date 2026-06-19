import { sendWhatsApp } from "@/libs/whatsapp";

describe("sendWhatsApp (Twilio)", () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...OLD_ENV };
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_WHATSAPP_FROM;
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  function configure() {
    process.env.TWILIO_ACCOUNT_SID = "ACxxxx";
    process.env.TWILIO_AUTH_TOKEN = "token";
    process.env.TWILIO_WHATSAPP_FROM = "whatsapp:+14155238886";
  }

  it("is inert (not_configured) when credentials are missing", async () => {
    const res = await sendWhatsApp({ to: "+971500000000", body: "hi" });
    expect(res).toEqual({ sent: false, reason: "not_configured" });
  });

  it("reports no_phone_number when configured but recipient has no number", async () => {
    configure();
    const res = await sendWhatsApp({ to: "", body: "hi" });
    expect(res).toEqual({ sent: false, reason: "no_phone_number" });
  });

  it("posts to the Twilio Messages API and reports sent on 2xx", async () => {
    configure();
    const fetchMock = jest
      .fn()
      .mockResolvedValue({ ok: true, text: async () => "" });
    // @ts-expect-error - inject mock fetch
    global.fetch = fetchMock;

    const res = await sendWhatsApp({ to: "+971 50 (123) 4567", body: "hello" });

    expect(res).toEqual({ sent: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("/Accounts/ACxxxx/Messages.json");
    expect(init.headers["Authorization"]).toBe(
      `Basic ${Buffer.from("ACxxxx:token").toString("base64")}`
    );
    expect(init.headers["Content-Type"]).toBe("application/x-www-form-urlencoded");
    const params = new URLSearchParams(init.body);
    // Number must be sanitized to digits + leading plus, with whatsapp: prefix.
    expect(params.get("To")).toBe("whatsapp:+971501234567");
    expect(params.get("From")).toBe("whatsapp:+14155238886");
    expect(params.get("Body")).toBe("hello");
  });

  it("prefixes whatsapp: on a bare From number", async () => {
    configure();
    process.env.TWILIO_WHATSAPP_FROM = "+14155238886";
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, text: async () => "" });
    // @ts-expect-error - inject mock fetch
    global.fetch = fetchMock;

    await sendWhatsApp({ to: "+971500000000", body: "hi" });
    const params = new URLSearchParams(fetchMock.mock.calls[0][1].body);
    expect(params.get("From")).toBe("whatsapp:+14155238886");
  });

  it("posts a Content Template (ContentSid + ContentVariables) for proactive messages", async () => {
    configure();
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, text: async () => "" });
    // @ts-expect-error - inject mock fetch
    global.fetch = fetchMock;

    const res = await sendWhatsApp({
      to: "+971500000000",
      template: { contentSid: "HX123", variables: { "1": "Sara", "2": "Case #12" } },
    });

    expect(res).toEqual({ sent: true });
    const params = new URLSearchParams(fetchMock.mock.calls[0][1].body);
    expect(params.get("ContentSid")).toBe("HX123");
    expect(params.get("ContentVariables")).toBe(
      JSON.stringify({ "1": "Sara", "2": "Case #12" })
    );
    expect(params.get("Body")).toBeNull();
  });

  it("returns no_content when neither body nor template is given (configured)", async () => {
    configure();
    const res = await sendWhatsApp({ to: "+971500000000" });
    expect(res).toEqual({ sent: false, reason: "no_content" });
  });

  it("returns api_error_<status> on a non-OK response", async () => {
    configure();
    // @ts-expect-error - inject mock fetch
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 401, text: async () => "bad token" });
    const res = await sendWhatsApp({ to: "+971500000000", body: "hi" });
    expect(res).toEqual({ sent: false, reason: "api_error_401" });
  });

  it("returns network_error when fetch throws", async () => {
    configure();
    // @ts-expect-error - inject mock fetch
    global.fetch = jest.fn().mockRejectedValue(new Error("ECONNRESET"));
    const res = await sendWhatsApp({ to: "+971500000000", body: "hi" });
    expect(res).toEqual({ sent: false, reason: "network_error" });
  });
});
