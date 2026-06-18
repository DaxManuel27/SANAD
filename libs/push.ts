// Expo push transport. Sends to the Expo push service, which relays to APNs/FCM.
// Basic sends work without credentials; if EXPO_ACCESS_TOKEN is set (recommended
// for production / enhanced security) it is attached as a Bearer token.
//
// Device tokens are stored in `device_tokens` (phase12) and registered by the
// mobile app via POST /api/push/register.

export interface PushResult {
  sent: boolean;
  reason?: string;
  tickets?: number;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

function isExpoToken(token: string) {
  return token.startsWith("ExponentPushToken[") || token.startsWith("ExpoPushToken[");
}

export async function sendExpoPush({
  tokens,
  title,
  body,
  data,
}: {
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Promise<PushResult> {
  const valid = (tokens || []).filter(isExpoToken);
  if (valid.length === 0) return { sent: false, reason: "no_tokens" };

  const messages = valid.map((to) => ({
    to,
    title,
    body,
    data: data ?? {},
    sound: "default" as const,
  }));

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (process.env.EXPO_ACCESS_TOKEN) {
      headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
    }

    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(messages),
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error("Expo push failed:", res.status, detail);
      return { sent: false, reason: `api_error_${res.status}` };
    }

    return { sent: true, tickets: valid.length };
  } catch (err: any) {
    console.error("Expo push error:", err?.message || err);
    return { sent: false, reason: "network_error" };
  }
}
