import { sendWhatsApp } from "@/libs/whatsapp";

describe("sendWhatsApp", () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...OLD_ENV };
    delete process.env.WHATSAPP_API_KEY;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it("is inert (not_configured) when credentials are missing", async () => {
    const res = await sendWhatsApp({ to: "+971500000000", body: "hi" });
    expect(res).toEqual({ sent: false, reason: "not_configured" });
  });

  it("reports no_phone_number when configured but recipient has no number", async () => {
    process.env.WHATSAPP_API_KEY = "key";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123";
    const res = await sendWhatsApp({ to: "", body: "hi" });
    expect(res).toEqual({ sent: false, reason: "no_phone_number" });
  });

  it("posts to the Meta Cloud API and reports sent on 2xx", async () => {
    process.env.WHATSAPP_API_KEY = "key";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123";
    const fetchMock = jest
      .fn()
      .mockResolvedValue({ ok: true, text: async () => "" });
    // @ts-expect-error - inject mock fetch
    global.fetch = fetchMock;

    const res = await sendWhatsApp({ to: "+971 50 (123) 4567", body: "hello" });

    expect(res).toEqual({ sent: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("/123/messages");
    const payload = JSON.parse(init.body);
    // Number must be sanitized to digits + leading plus.
    expect(payload.to).toBe("+971501234567");
    expect(payload.messaging_product).toBe("whatsapp");
    expect(payload.text.body).toBe("hello");
  });

  it("returns api_error_<status> on a non-OK response", async () => {
    process.env.WHATSAPP_API_KEY = "key";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123";
    // @ts-expect-error - inject mock fetch
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 401, text: async () => "bad token" });
    const res = await sendWhatsApp({ to: "+971500000000", body: "hi" });
    expect(res).toEqual({ sent: false, reason: "api_error_401" });
  });

  it("returns network_error when fetch throws", async () => {
    process.env.WHATSAPP_API_KEY = "key";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123";
    // @ts-expect-error - inject mock fetch
    global.fetch = jest.fn().mockRejectedValue(new Error("ECONNRESET"));
    const res = await sendWhatsApp({ to: "+971500000000", body: "hi" });
    expect(res).toEqual({ sent: false, reason: "network_error" });
  });
});
