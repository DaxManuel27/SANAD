import { sendExpoPush } from "@/libs/push";

describe("sendExpoPush", () => {
  beforeEach(() => {
    delete process.env.EXPO_ACCESS_TOKEN;
  });

  it("returns no_tokens when no valid Expo tokens are supplied", async () => {
    const res = await sendExpoPush({ tokens: [], title: "t", body: "b" });
    expect(res).toEqual({ sent: false, reason: "no_tokens" });
  });

  it("filters out malformed tokens and only sends valid Expo tokens", async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue({ ok: true, text: async () => "{}" });
    // @ts-expect-error - inject mock fetch
    global.fetch = fetchMock;

    const res = await sendExpoPush({
      tokens: ["garbage", "ExponentPushToken[abc]", "", "ExpoPushToken[def]"],
      title: "Lab result",
      body: "Your result is ready",
      data: { caseId: "case-1" },
    });

    expect(res).toEqual({ sent: true, tickets: 2 });
    const [, init] = fetchMock.mock.calls[0];
    const messages = JSON.parse(init.body);
    expect(messages).toHaveLength(2);
    expect(messages[0].to).toBe("ExponentPushToken[abc]");
    expect(messages[0].data).toEqual({ caseId: "case-1" });
    expect(messages[0].sound).toBe("default");
  });

  it("does not attach Authorization header without EXPO_ACCESS_TOKEN", async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue({ ok: true, text: async () => "{}" });
    // @ts-expect-error - inject mock fetch
    global.fetch = fetchMock;
    await sendExpoPush({ tokens: ["ExpoPushToken[x]"], title: "t", body: "b" });
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBeUndefined();
  });

  it("attaches a Bearer token when EXPO_ACCESS_TOKEN is set", async () => {
    process.env.EXPO_ACCESS_TOKEN = "secret";
    const fetchMock = jest
      .fn()
      .mockResolvedValue({ ok: true, text: async () => "{}" });
    // @ts-expect-error - inject mock fetch
    global.fetch = fetchMock;
    await sendExpoPush({ tokens: ["ExpoPushToken[x]"], title: "t", body: "b" });
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe("Bearer secret");
  });

  it("returns api_error_<status> on a non-OK response", async () => {
    // @ts-expect-error - inject mock fetch
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 400, text: async () => "bad" });
    const res = await sendExpoPush({
      tokens: ["ExpoPushToken[x]"],
      title: "t",
      body: "b",
    });
    expect(res).toEqual({ sent: false, reason: "api_error_400" });
  });
});
