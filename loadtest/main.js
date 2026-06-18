// SANAD k6 load test — reads (PostgREST), writes (case insert), and Realtime
// (WebSocket) against a STAGING Supabase + Vercel stack. Auth tokens for a pool
// of seeded users are minted once in setup() and shared across VUs.
//
// Prereqs: `brew install k6`, and run `node loadtest/seed.mjs` first.
//
// Run (200 concurrent default):
//   SUPABASE_URL=https://<staging>.supabase.co \
//   SUPABASE_ANON_KEY=<anon> \
//   k6 run loadtest/main.js
//
// Tune: TARGET_VUS=400 AUTH_POOL_SIZE=100 LOADTEST_PASSWORD=... k6 run loadtest/main.js
//
// ⚠️ STAGING ONLY. Allowlist your IP or disable the Vercel WAF / raise Supabase
// Auth rate limits on staging, or the limiter will throttle the test itself.

import http from "k6/http";
import ws from "k6/ws";
import { check, sleep, fail } from "k6";

const SUPABASE_URL = __ENV.SUPABASE_URL || __ENV.NEXT_PUBLIC_SUPABASE_URL;
const ANON = __ENV.SUPABASE_ANON_KEY || __ENV.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const PASSWORD = __ENV.LOADTEST_PASSWORD || "LoadTest123!";
const PREFIX = __ENV.LOADTEST_USER_PREFIX || "loadtest";
const POOL = parseInt(__ENV.AUTH_POOL_SIZE || "50", 10);
const TARGET = parseInt(__ENV.TARGET_VUS || "200", 10);

if (!SUPABASE_URL || !ANON) fail("Set SUPABASE_URL and SUPABASE_ANON_KEY");
if (/\bprod\b/i.test(SUPABASE_URL)) fail("URL looks like production — staging only");

// Ramp: warm-up -> peak -> hold -> down. `peak` is this scenario's share of TARGET.
function ramp(peak) {
  return [
    { duration: "1m", target: Math.ceil(peak * 0.3) },
    { duration: "2m", target: peak },
    { duration: "3m", target: peak },
    { duration: "1m", target: 0 },
  ];
}

export const options = {
  scenarios: {
    reads: { executor: "ramping-vus", exec: "reads", startVUs: 0, stages: ramp(Math.ceil(TARGET * 0.6)), tags: { scenario: "reads" } },
    writes: { executor: "ramping-vus", exec: "writes", startVUs: 0, stages: ramp(Math.ceil(TARGET * 0.15)), tags: { scenario: "writes" } },
    realtime: { executor: "ramping-vus", exec: "realtime", startVUs: 0, stages: ramp(Math.ceil(TARGET * 0.25)), tags: { scenario: "realtime" } },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    // Realistic targets for the free-tier (Nano) at high concurrency. Tighten
    // these once on a paid compute add-on.
    "http_req_duration{scenario:reads}": ["p(95)<1500"],
    "http_req_duration{scenario:writes}": ["p(95)<1500"],
    ws_connecting: ["p(95)<1000"],
  },
};

// setup() runs once; mints a JWT per seeded user and shares the array with VUs.
export function setup() {
  const tokens = [];
  for (let i = 0; i < POOL; i++) {
    const res = http.post(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      JSON.stringify({ email: `${PREFIX}+${i}@loadtest.local`, password: PASSWORD }),
      { headers: { apikey: ANON, "Content-Type": "application/json" } }
    );
    if (res.status === 200) {
      const body = res.json();
      tokens.push({ token: body.access_token, userId: body.user.id });
    }
  }
  if (tokens.length === 0) fail("No tokens minted — did you run loadtest/seed.mjs?");
  console.log(`Authenticated ${tokens.length}/${POOL} users`);
  return { tokens };
}

const pick = (data) => data.tokens[(__VU + __ITER) % data.tokens.length];
const authHeaders = (t) => ({ apikey: ANON, Authorization: `Bearer ${t}` });

// Read-heavy: the case list a dashboard loads (RLS-evaluated per row).
export function reads(data) {
  const a = pick(data);
  const res = http.get(
    `${SUPABASE_URL}/rest/v1/cases?select=id,title,status,urgency_level,created_at&order=created_at.desc&limit=20`,
    { headers: authHeaders(a.token), tags: { scenario: "reads" } }
  );
  // PostgREST returns 200 for full collections and 206 (Partial Content) for
  // limit/range queries — both are success. A real failure is 4xx/5xx.
  check(res, { "reads 2xx": (r) => r.status >= 200 && r.status < 300 });
  if (res.status >= 400) console.error(`read ${res.status}: ${res.body}`);
  sleep(Math.random() * 2 + 1);
}

// Write path: a patient submitting a case (RLS requires user_id = auth.uid()).
// Align this payload with your actual NOT NULL columns if the insert 4xx's.
export function writes(data) {
  const a = pick(data);
  const res = http.post(
    `${SUPABASE_URL}/rest/v1/cases`,
    JSON.stringify({
      user_id: a.userId,
      title: `LT case ${__VU}-${__ITER}`,
      medical_condition: "load-test",
      detailed_description: "synthetic",
      urgency_level: "low",
      status: "pending",
    }),
    { headers: { ...authHeaders(a.token), "Content-Type": "application/json", Prefer: "return=minimal" }, tags: { scenario: "writes" } }
  );
  check(res, { "write 2xx": (r) => r.status >= 200 && r.status < 300 });
  sleep(Math.random() * 4 + 2);
}

// Realtime: hold an authenticated WebSocket open (concurrent-connection ceiling
// is the real Supabase Realtime limit). Joins a topic + heartbeats.
export function realtime(data) {
  const a = pick(data);
  const url = `${SUPABASE_URL.replace(/^https/, "wss")}/realtime/v1/websocket?apikey=${ANON}&vsn=1.0.0`;
  const res = ws.connect(url, {}, function (socket) {
    socket.on("open", () => {
      socket.send(JSON.stringify({
        topic: `realtime:loadtest`,
        event: "phx_join",
        payload: { config: { broadcast: { self: false } }, access_token: a.token },
        ref: "1",
      }));
      // heartbeat every 25s so Realtime keeps the socket alive
      socket.setInterval(() => socket.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: "hb" })), 25000);
      // hold the connection ~30s then close (simulates an active chat session)
      socket.setTimeout(() => socket.close(), 30000);
    });
  });
  check(res, { "ws 101": (r) => r && r.status === 101 });
}
