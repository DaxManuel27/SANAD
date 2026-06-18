// Find the Supabase Realtime concurrent-connection ceiling (free tier = 200).
// Ramps held WebSocket connections from 0 past the cap; when the limit is hit,
// new connections stop returning 101 and the `ws 101` check starts failing.
//
//   set -a; source .env.local; set +a
//   MAX_WS=300 k6 run loadtest/realtime-cap.js
//
// Each VU opens one WS and holds it ~60s, so concurrent connections ≈ active VUs.
// Watch the `ws 101` check rate and `ws_session_duration`: the VU count where
// 101s start failing is your Realtime ceiling. ⚠️ STAGING / pre-launch only.

import ws from "k6/ws";
import { check, fail } from "k6";

const SUPABASE_URL = __ENV.SUPABASE_URL || __ENV.NEXT_PUBLIC_SUPABASE_URL;
const ANON = __ENV.SUPABASE_ANON_KEY || __ENV.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const MAX_WS = parseInt(__ENV.MAX_WS || "300", 10);
const HOLD_S = parseInt(__ENV.HOLD_S || "60", 10);

if (!SUPABASE_URL || !ANON) fail("Set SUPABASE_URL and SUPABASE_ANON_KEY");
if (/\bprod\b/i.test(SUPABASE_URL)) fail("URL looks like production — staging only");

export const options = {
  scenarios: {
    cap: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "2m", target: MAX_WS }, // ramp up past the cap
        { duration: "2m", target: MAX_WS }, // hold at peak
        { duration: "30s", target: 0 },
      ],
      gracefulStop: `${HOLD_S}s`,
    },
  },
  thresholds: {
    // If this check stays at 100%, you never hit the cap; a drop marks the ceiling.
    "checks{check:ws 101}": ["rate>0.99"],
  },
};

export default function () {
  const url = `${SUPABASE_URL.replace(/^https/, "wss")}/realtime/v1/websocket?apikey=${ANON}&vsn=1.0.0`;
  const res = ws.connect(url, {}, function (socket) {
    socket.on("open", () => {
      socket.send(JSON.stringify({
        topic: "realtime:cap-test",
        event: "phx_join",
        payload: { config: {} },
        ref: "1",
      }));
      socket.setInterval(() => socket.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: "hb" })), 25000);
      socket.setTimeout(() => socket.close(), HOLD_S * 1000);
    });
    socket.on("error", () => {}); // rejected/closed connections count via the 101 check
  });
  check(res, { "ws 101": (r) => r && r.status === 101 }, { check: "ws 101" });
}
