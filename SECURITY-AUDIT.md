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
**Fix:** upgraded `next` 14.1.4 → **15.5.19** (+ `eslint-config-next`,
`@supabase/ssr` → 0.12). Confirmed GHSA-7gfc-8cq8-jh5f and all other Next.js
**core** advisories (DoS / cache-poisoning / conditional XSS-SSRF) no longer
appear in `npm audit`. Build, `tsc`, and tests pass on Next 15. (Was an interim
14.2.35; completed to 15.5.x per the follow-up plan.)

### C4 — Transitive `form-data` unsafe boundary (critical CVE) ✅
**Fix:** `npm audit fix` (non-breaking). `npm audit` critical count is now **0**.

---

## Medium findings

### M1 — No security headers / CSP ✅
**Fix:** `next.config.js` sets HSTS, `X-Frame-Options: DENY`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
A **nonce-based strict Content-Security-Policy** is now enforced in
`middleware.ts` (per-request nonce + `strict-dynamic`; `connect-src` allows
Supabase REST + Realtime `wss`). Verified at runtime: CSP header present, Next
scripts nonced.

### M2 — No rate limiting / abuse protection 🟡 (config, decided)
Public endpoints have no app-level rate limiting. **Decision: use Vercel WAF +
Supabase Auth limits** (no app dependency). Action items (dashboard, not code):
- **Vercel → Firewall/WAF:** rate-limit rules on `/api/*`, especially
  `/api/intake/email`, `/api/support`, `/api/insurance/register`,
  `/api/cases/notify-submission`.
- **Supabase → Auth → Rate Limits:** tune sign-up / sign-in / OTP. This is the
  control for `/login` + `/register`, which call Supabase directly from the
  browser and never reach our server (so they can't be limited in our code).
Record chosen thresholds here once configured.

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
| O1 | **Next.js residual advisories** | High | ✅ Resolved — upgraded to Next 15.5.19. Only a transitive `postcss` (moderate, via next) remains. |
| O2 | **Content-Security-Policy** | Medium | ✅ Done — nonce-based strict CSP in `middleware.ts` |
| M2 | **Rate limiting** | Medium | 🟡 Decided: Vercel WAF + Supabase Auth limits (dashboard config; see M2 above) |
| O3 | **At-rest PHI encryption** of `messages.content` | Compliance | ✅ Decision: satisfied by Supabase AES-256 disk encryption + signed **BAA** (see below). App-level column encryption rejected (breaks realtime/search). |
| — | Phase 2/3 message RLS (post-into-stranger's-case, verified sender display) | Low | `docs/phase2-message-rls.md` |
| — | Mobile/Expo dependency advisories (separate EAS build path) | Mostly build-time | Review at mobile release |

## At-rest PHI encryption — decision (O3)
Supabase encrypts all data at rest with **AES-256 at the disk level** on every
project. For SANAD this satisfies at-rest encryption, **contingent on a signed
Supabase BAA** (paid plan) — added to the launch checklists. Application-level
column encryption of `messages.content` was considered and rejected: it breaks
realtime chat rendering and search and adds key-management burden for little
marginal benefit once disk encryption + BAA are in place.

---

## Migrations — RUN order (Supabase SQL Editor)
1. `supabase/rls-fix-migration.sql` (RLS coverage + message insert hardening) ✅ run & verified 2026-06-18
2. `supabase/security-hardening-migration.sql` (role-escalation fixes) ✅ run & verified 2026-06-18
3. `supabase/storage-setup.sql` (private buckets) ✅ run & verified 2026-06-18
4. `supabase/rls-recursion-fix-migration.sql` (profiles RLS recursion) ⏳ **RUN THIS**
> Re-run this same set on any *new* Supabase project (e.g. a separate prod).

### M6 — Infinite recursion in `profiles` RLS (found via load test) ✅ fix written
The "Admins can view/update all profiles" policies queried `profiles` inside a
profiles policy (42P17 recursion). Because other tables gate on
`EXISTS (SELECT FROM profiles WHERE id=auth.uid() AND role …)`, **every
role-checked read returned HTTP 500** — not just under load; this broke reads
for all users. Fixed by moving the admin check into a SECURITY DEFINER
`is_sanad_admin()` (mirrors `is_sanad_staff()`). Apply migration #4 above.

## Deploy note
The `next` upgrade requires a fresh Vercel build. After deploy, verify login,
signup, and an authenticated route still work (the middleware + auth path changed
version).
