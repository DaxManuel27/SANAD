# SANAD Load Testing (k6)

Load tests for the SANAD stack: PostgREST reads, case-insert writes, and
Realtime WebSocket connections — the three things that actually stress Supabase
(the bottleneck; Vercel autoscales).

## ⚠️ Staging only
- **Never run against production** or with real patient data (PHI, cost, data
  corruption). Use a dedicated staging Supabase project + Vercel preview, seeded
  with synthetic data. Both scripts refuse URLs containing `prod`.
- The Vercel **WAF** and Supabase **Auth rate limits** we added will throttle
  synthetic traffic. On staging, allowlist your test IP / disable the WAF and
  raise Auth limits, or the test measures the limiter, not the app.

## Prerequisites
- [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) — `brew install k6`
- Node (for seeding) + repo deps installed (`npm install` — uses `@supabase/supabase-js`)
- A staging Supabase project with **all migrations run** (so it mirrors prod)

## 1. Seed synthetic users
```bash
SUPABASE_URL=https://<staging>.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=<service-role key> \
LOADTEST_POOL=50 \
node loadtest/seed.mjs
```
Creates `loadtest+0@loadtest.local … loadtest+49@loadtest.local` (password
`LoadTest123!` by default), each with one case. The auth pool size in the k6 run
must be ≤ the number seeded.

## 2. Run the load test (default: 200 concurrent VUs)
```bash
SUPABASE_URL=https://<staging>.supabase.co \
SUPABASE_ANON_KEY=<anon key> \
k6 run loadtest/main.js
```
Tune with env vars:
```bash
TARGET_VUS=400 AUTH_POOL_SIZE=100 LOADTEST_PASSWORD=LoadTest123! \
  k6 run loadtest/main.js
```
Traffic split: ~60% reads, ~15% writes, ~25% realtime. Each scenario ramps
warm-up → peak → 3-min hold → ramp-down (~7 min total).

## 3. What to watch (the test reveals the bottleneck, not k6 itself)
- **k6 output:** `http_req_duration` p95/p99 per scenario, `http_req_failed`
  rate, `ws_connecting`. Thresholds are set (reads p95<800ms, writes p95<1.5s,
  <1% errors) — a red threshold = the knee.
- **Supabase dashboard:** DB CPU, **active connections vs pool size** (pool
  exhaustion is the usual first failure — use Supavisor transaction pooling),
  Realtime concurrent connections, slow queries.
- **Vercel:** function duration/concurrency, 5xx rate.

## 4. Clean up
```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node loadtest/seed.mjs --delete
```
Deletes the `loadtest+*` users; their cases cascade via FK.

## Free-tier baseline (measured 2026-06-18)

Against the Supabase **free tier (Nano compute)**, fresh/empty DB:

| Test | Result |
|---|---|
| HTTP, 200 concurrent VUs (60/15/25 reads/writes/realtime) | 100% checks pass, **0.09% errors**; p50 **169ms**, p90 718ms, **p95 1.16s** |
| Realtime cap (`realtime-cap.js`, ramp to 300 WS) | **~200 concurrent connection ceiling** (hard cap) — 201st rejected |

Takeaways:
- Free-tier **hard ceiling = ~200 concurrent Realtime connections** (each open chat = 1).
- HTTP compute (Nano) serves 200 concurrent at sub-second median; it *degrades*
  (soft) beyond that, and reads slow as `cases` grows **without** the
  `(user_id, created_at)` index — added in `supabase/perf-indexes-migration.sql`.
- Upgrade trigger: move to a paid compute add-on (HTTP latency) + Pro (raises the
  Realtime cap) as real concurrency climbs.

## Notes / tuning
- If `writes` returns 4xx, align the insert payload in `main.js` (`writes()`)
  with your actual NOT NULL columns on `cases`.
- The Realtime block holds each socket ~30s to simulate an active chat session;
  raise `TARGET_VUS` realtime share to find the concurrent-connection ceiling for
  your Supabase plan.
- Start at a realistic target (expected concurrent patients/caregivers) and ramp
  to ~2–3× before declaring capacity.
- For richer charts, pipe to k6 Cloud or Grafana: `k6 run --out cloud loadtest/main.js`.
