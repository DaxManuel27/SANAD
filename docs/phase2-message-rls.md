# Message-security follow-ups (deferred)

Covers two tracked items layered on Phase 1 (`from_user_id = auth.uid()`, done):
**Phase 2** — case-participation RLS; **Phase 3** — verified sender display.

---

## Phase 2 — Case-participation RLS for `messages`

**Status:** planned, not yet implemented.
**Prereq:** Phase 1 (`from_user_id = auth.uid()` insert check) — done, in
`supabase/rls-fix-migration.sql`.

## Goal
A logged-in user can already only post *as themselves* (Phase 1). Phase 2 adds:
a user may only insert a message into a case they are a **participant of**, so an
authenticated user can't drop messages into a stranger's case thread.

Target policy:
```sql
create policy "messages_authenticated_insert" on public.messages
  for insert to authenticated
  with check (
    from_user_id = auth.uid()
    and (related_case_id is null or public.can_access_case(related_case_id))
  );
```
(`related_case_id is null` keeps non-case system/inbox messages working.)

## Why it's deferred
The participation rule is not a single FK. It must mirror **exactly** how each
portal scopes the cases it can act on, or legitimate sends start failing in prod.
Charity and insurance are the hard ones.

## The helper to build
```sql
create or replace function public.can_access_case(cid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.cases c
    where c.id = cid
      and (
        c.user_id = auth.uid()                 -- patient (owner)
        or c.assigned_doctor_id = auth.uid()   -- assigned caregiver
        or public.is_sanad_staff()             -- admin / case_manager / nurse / caregiver
      )
  )
  -- charity: the case's patient was registered by this charity
  or exists (
    select 1 from public.cases c
    join public.profiles p on p.id = c.user_id
    where c.id = cid and p.registered_by_charity_id = auth.uid()
  )
  -- charity: this charity has a support row on the case
  or exists (
    select 1 from public.charity_support cs
    where cs.case_id = cid and cs.charity_id = auth.uid()
  )
  -- insurance: TODO — confirm the insurer↔case link (see open questions)
  ;
$$;
```

## MUST verify before enabling (or it breaks sends)
Cross-check the helper against each portal's actual case query + the message
insert site:

- [ ] **Patient** — `CaseChat.tsx`, mobile `chat.tsx`: posts to own case (`c.user_id`). ✅ covered.
- [ ] **Caregiver** — `CaregiverPortal.tsx:195/:220`: only assigned cases (`assigned_doctor_id`). Confirm the portal never messages a non-assigned case.
- [ ] **Nurse / Case Manager** — `NursePortal.tsx:127`, `CaseManagerPortal.tsx:131`: covered by `is_sanad_staff()`.
- [ ] **Charity** — `CharityPortal.tsx:200` (approve support) and `:247` (endorse):
      confirm that at the moment of sending, EITHER a `charity_support` row exists
      for `(case_id, charity_id)` OR the patient's `registered_by_charity_id`
      matches. ⚠️ If the message is sent *before* the support row is committed,
      the check fails — reorder so support insert precedes the message, or relax.
- [ ] **Insurance** — `insurance/case-decision/route.ts:49`: determine the real
      insurer↔case relationship (column on `cases`? a member-link table?) and add
      that branch. **Open question — must resolve before enabling.**

## Open questions
1. How is an insurance company linked to a case? (No obvious FK confirmed yet —
   `insurer_decision` columns exist on `cases`, but what ties a *specific* insurer
   user to the case?) The insurance branch of `can_access_case` depends on this.
2. Charity ordering: does `CharityPortal` insert `charity_support` before the
   message? If not, sequence it so, or the participation check rejects the message.

## Tests to add (RLS regression)
Add as SQL or an integration test (e.g. supabase-js with two seeded users):
- [ ] Patient A **cannot** insert a message into Patient B's case.
- [ ] Patient A **can** insert into their own case.
- [ ] Assigned caregiver **can**; non-assigned caregiver **cannot** (note: blocked
      only if `is_sanad_staff()` is later narrowed — today any staff passes).
- [ ] Charity with a support row **can**; unrelated charity **cannot**.
- [ ] Insurance user linked to the case **can**; unrelated insurer **cannot**.
- [ ] `from_user_id != auth.uid()` is always rejected (Phase 1 regression).

## Rollout
1. Build + unit-check `can_access_case` against a seeded DB.
2. Add the RLS tests above; all green.
3. Swap the policy `with check` to include `can_access_case(related_case_id)`.
4. Smoke-test each portal's send path in staging before prod.

## Estimated effort
~Half a day, dominated by resolving the insurance link + charity ordering and
writing the regression tests.

---

# Phase 3 — Display a verified sender (`from_name` hardening)

**Status:** planned, not yet implemented.

## The residual issue
After Phase 1, `from_user_id` is the real, DB-enforced sender. But the UI renders
the free-text `from_name` (e.g. `CaseChat.tsx:264`), which the inserting client
sets. So a sender could type `from_name = "Dr. SANAD (verified)"` and the
recipient's chat would show that label even though it's attacker-controlled.

## Proportionate-risk note (why this is not urgent)
A case chat thread is between the patient and SANAD staff. A patient can only
insert into **their own** case (enforced once Phase 2 lands), so the blast radius
is: a patient could spoof a display name **to the staff handling their own case**.
They cannot reach other patients or other cases. Real-world impact is low — this
is polish/defense-in-depth, not an open hole.

## Key constraint discovered
You can't simply embed `profiles!from_user_id(full_name, role)` in the chat
query: `profiles` RLS only allows reading your **own** row (plus charity→patient,
insurance→member, admin→all). A patient viewing a staff message would get `null`.
So verified sender info must come from a narrow `SECURITY DEFINER` accessor that
returns ONLY safe columns (never the full profile row — that holds phone,
nationality, emirate, etc., and RLS can't do column-level filtering).

## Recommended approach — `SECURITY DEFINER` label accessor
```sql
create or replace function public.message_sender_labels(ids uuid[])
returns table (id uuid, full_name text, role text)
language sql security definer stable
set search_path = public
as $$
  select id, full_name, role from public.profiles where id = any(ids);
$$;
-- returns name + role only; safe to expose. Grant execute to authenticated.
```
Then in chat:
1. After loading messages, collect distinct `from_user_id`s and
   `supabase.rpc("message_sender_labels", { ids })` → map.
2. Render the **verified** `full_name` + a role badge (e.g. "SANAD Staff" when
   `role in (admin,case_manager,nurse,caregiver)"), NOT `m.from_name`.
3. On realtime INSERT, resolve any new sender id not already in the map.

### Why not a BEFORE INSERT trigger to overwrite `from_name`?
Considered and rejected: a trigger that stamps `from_name`/`from_role` from the
sender's profile would also fire on service-role notification inserts — which set
`from_user_id` to a staff id but intentionally brand `from_name` as
"SANAD Care Team". The trigger would clobber that branding. The read-time RPC
keeps system branding intact while still showing verified identity for chat.

## Surfaces to update
- [ ] `components/sanad/CaseChat.tsx` — line ~264 render + load/realtime resolve
- [ ] `apps/mobile/app/cases/[id]/chat.tsx` — `from_name` render
- [ ] messages **inbox** views (web dashboard + mobile messages tab) — these show
      service-role notifications (`from_user_id` null → keep `from_name`, trusted),
      so only chat-style `from_user_id`-bearing rows need the verified label.

## Tests
- [ ] A peer-set `from_name` is NOT shown; the verified profile name is.
- [ ] Staff messages show the role badge; patient messages don't.
- [ ] System notifications (`from_user_id` null) still show their branded name.

## Estimated effort
~2–3 hours: the SQL accessor + the web chat render, then mirror in mobile.
