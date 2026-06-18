# SANAD — Security Audit

Date: 2026-06-17. Scope: web app (Next.js + Supabase), data layer (RLS),
storage, API routes, auth, dependencies. This is a point-in-time review — it
reduces risk, it does not prove the absence of all vulnerabilities.

Legend: ✅ fixed · 🟡 mitigated/deferred · 🔴 open

---

## Critical findings (FIXED)

### C1 — Self privilege escalation via `profiles` UPDATE ✅
The "Users can update their own profile" policy (`USING auth.uid() = id`) had no
column guard, so any user could `update({ role: 'admin' })` on their own row and
become an admin.
**Fix:** `security-hardening-migration.sql` adds a `BEFORE UPDATE` trigger
(`prevent_unauthorized_role_change`) that rejects role changes unless the actor is
an admin (or the service role). Legitimate admin role changes (RoleSwitcher) still
work.

### C2 — Privilege escalation via signup metadata ✅
`handle_new_user()` set role from `raw_user_meta_data->>'role'`, which is
client-controlled in `auth.signUp({ options: { data: { role } } })`. Anyone could
sign up directly as `admin`.
**Fix:** trigger rewritten to hard-force `role = 'patient'`. Staff/charity/
insurance accounts are provisioned only via the admin service-role routes.
`insurance/register` changed from `insert` → `upsert` so it still sets its role
after the trigger writes `patient`.

### C3 — Next.js middleware authorization bypass (CVE-2025-29927) ✅
`middleware.ts` enforces route protection; the running version (14.1.4) was
vulnerable to the `x-middleware-subrequest` bypass.
**Fix:** upgraded `next` 14.1.4 → **14.2.35** (+ `eslint-config-next`). Confirmed
the advisory (GHSA-7gfc-8cq8-jh5f) no longer appears in `npm audit`.

### C4 — Transitive `form-data` unsafe boundary (critical CVE) ✅
**Fix:** `npm audit fix` (non-breaking). `npm audit` critical count is now **0**.

---

## Medium findings

### M1 — No security headers / CSP ✅
**Fix:** `next.config.js` now sets HSTS, `X-Frame-Options: DENY`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` on
all responses. (A full `Content-Security-Policy` is not yet added — see O2.)

### M2 — No rate limiting / abuse protection 🔴
Public endpoints (`/register`, `/login`, `/api/intake/*`, `/api/support`) have no
rate limiting. Risk: credential stuffing, signup spam, notification abuse.
**Recommended:** Vercel’s built-in protection, or an Upstash/`@vercel/kv` limiter
on auth + public POST routes. Not code-fixable without choosing an infra
dependency — decide and implement before launch.

### M3 — Anonymous writes to `messages` / `activity_log` ✅
(From earlier pass.) Insert policies were `WITH CHECK (true)` with no role clause;
restricted to authenticated, and `messages` further to `from_user_id = auth.uid()`
(see `rls-fix-migration.sql` and `docs/phase2-message-rls.md`).

### M4 — RLS coverage gaps ✅
(From earlier pass.) `case_feedback`, `prescription_deliveries`,
`charity_preferences` had RLS off; `device_tokens`, `external_reviewers` had no
policy. Fixed in `rls-fix-migration.sql`.

### M5 — Storage buckets public ✅
(From earlier pass.) Now private with signed-URL access (`storage-setup.sql`,
`/api/files`).

---

## Checked and OK (no action needed)

- ✅ **Service-role key** is server-only (never `NEXT_PUBLIC`, never in client bundle).
- ✅ **API route authorization** — privileged routes check role; case-action routes
  verify ownership (e.g. `cases/[id]/reopen` 403s non-owners); admin routes gate on
  `role === 'admin'`.
- ✅ **XSS** — no `dangerouslySetInnerHTML` / `innerHTML` in app code.
- ✅ **SSRF** — no server-side fetch of user-controlled URLs (only the fixed
  graph.facebook.com WhatsApp endpoint).
- ✅ **Open redirect** — auth callback redirects to its own origin + a static
  config path, no user-controlled target.
- ✅ **Injection** — no `eval`/`Function`/`child_process`; Supabase queries are
  parameterized; the only interpolated PostgREST filter uses the caller's own uid.

---

## Open / deferred items

| ID | Item | Severity | Status |
|----|------|----------|--------|
| O1 | **Next.js residual advisories** — DoS / cache-poisoning / conditional XSS/SSRF fixed only in **Next 15.5.x**. Requires a 14→15 major upgrade (async `cookies`/`headers`/`params` — breaking). | High (mostly DoS) | Planned upgrade + full test pass |
| O2 | **Content-Security-Policy** not yet defined | Medium | Add a CSP header (needs allowlist for Supabase, fonts, images) |
| M2 | **Rate limiting** | Medium | Choose infra, implement on auth/public routes |
| — | Phase 2/3 message RLS (post-into-stranger's-case, verified sender display) | Low | `docs/phase2-message-rls.md` |
| — | At-rest PHI encryption of `messages.content` | Compliance | Decide with client |
| — | Mobile/Expo dependency advisories (separate EAS build path) | Mostly build-time | Review at mobile release |

---

## Migrations to run (Supabase SQL Editor, in order)
1. `supabase/rls-fix-migration.sql` (RLS coverage + message insert hardening)
2. `supabase/security-hardening-migration.sql` (role-escalation fixes)
3. `supabase/storage-setup.sql` (private buckets) — if not already re-run

## Deploy note
The `next` upgrade requires a fresh Vercel build. After deploy, verify login,
signup, and an authenticated route still work (the middleware + auth path changed
version).
