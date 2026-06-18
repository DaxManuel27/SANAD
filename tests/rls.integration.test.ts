// RLS integration tests — verify the Row-Level Security guarantees we hardened
// actually hold against a live Supabase. These are the assertions that would
// have caught the recursion bug and that protect patient data isolation.
//
// OPT-IN: needs a live Supabase. Skipped unless SUPABASE_URL (or
// NEXT_PUBLIC_SUPABASE_URL) + SUPABASE_SERVICE_ROLE_KEY + an anon key are set,
// so `npm test` stays green without creds. Self-loads `.env.local` if present.
//
//   STAGING / pre-launch only — creates two temp users and deletes them after.
//   Refuses URLs containing "prod".
//
//   Run: (with .env.local present)  npm test -- rls.integration
//        or  SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... SUPABASE_ANON_KEY=... npm test

import fs from "fs";
import path from "path";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Load .env.local into process.env for any var not already set (local convenience).
(function loadEnvLocal() {
  const p = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
})();

const URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const ANON = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

const isProd = /\bprod\b/i.test(URL);
const HAS_CREDS = !!(URL && SERVICE_KEY && ANON);
const run = HAS_CREDS && !isProd ? describe : describe.skip;

if (!HAS_CREDS) console.warn("[rls] skipped — set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY + anon key to run");
if (isProd) console.warn("[rls] skipped — URL looks like production");

const PASSWORD = "RlsTest123!";
const stamp = Date.now();

run("RLS data isolation & integrity", () => {
  let admin: SupabaseClient;
  const users: { label: "A" | "B"; id: string; email: string; client: SupabaseClient }[] = [];

  const get = (l: "A" | "B") => users.find((u) => u.label === l)!;

  // Build a client that acts AS a given user (their JWT drives RLS).
  function authedClient(token: string): SupabaseClient {
    return createClient(URL, ANON, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
  }

  beforeAll(async () => {
    admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false } });

    for (const label of ["A", "B"] as const) {
      const email = `rlstest+${label}-${stamp}@loadtest.local`;
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: `RLS ${label}` },
      });
      if (error || !data.user) throw new Error(`create ${label}: ${error?.message}`);
      const id = data.user.id;

      // Seed a case + a message for each (service role bypasses RLS).
      await admin.from("cases").insert({
        user_id: id,
        title: `RLS ${label} case`,
        medical_condition: "rls-test",
        urgency_level: "low",
        status: "pending",
      });
      await admin.from("messages").insert({
        user_id: id,
        from_user_id: id,
        from_name: `RLS ${label}`,
        subject: "seed",
        content: "seed",
      });

      // Sign in to get a user-scoped client.
      const anon = createClient(URL, ANON, { auth: { persistSession: false } });
      const { data: s, error: e2 } = await anon.auth.signInWithPassword({ email, password: PASSWORD });
      if (e2 || !s.session) throw new Error(`signin ${label}: ${e2?.message}`);
      users.push({ label, id, email, client: authedClient(s.session.access_token) });
    }
  }, 60000);

  afterAll(async () => {
    for (const u of users) await admin.auth.admin.deleteUser(u.id); // cases/messages cascade
  }, 60000);

  it("a patient sees their own cases but NOT another patient's", async () => {
    const A = get("A"), B = get("B");
    const own = await A.client.from("cases").select("id").eq("user_id", A.id);
    expect(own.error).toBeNull();
    expect((own.data ?? []).length).toBeGreaterThan(0);

    const other = await A.client.from("cases").select("id").eq("user_id", B.id);
    expect(other.error).toBeNull();
    expect(other.data ?? []).toHaveLength(0); // RLS filters B's rows out
  });

  it("a patient CANNOT escalate their own role to admin", async () => {
    const A = get("A");
    const upd = await A.client.from("profiles").update({ role: "admin" }).eq("id", A.id);
    expect(upd.error).not.toBeNull(); // prevent_unauthorized_role_change trigger raises

    // And the role is unchanged in the DB.
    const { data } = await admin.from("profiles").select("role").eq("id", A.id).single();
    expect(data?.role).toBe("patient");
  });

  it("a patient CANNOT insert a case owned by another user", async () => {
    const A = get("A"), B = get("B");
    const ins = await A.client.from("cases").insert({
      user_id: B.id,
      title: "forged",
      medical_condition: "x",
      urgency_level: "low",
      status: "pending",
    });
    expect(ins.error).not.toBeNull(); // cases insert WITH CHECK (auth.uid() = user_id)
  });

  it("an anonymous client CANNOT insert a message", async () => {
    const anon = createClient(URL, ANON, { auth: { persistSession: false } });
    const ins = await anon.from("messages").insert({
      user_id: get("A").id,
      from_name: "anon",
      subject: "x",
      content: "x",
    });
    expect(ins.error).not.toBeNull(); // messages insert is TO authenticated
  });

  it("a patient CANNOT forge a message as another user", async () => {
    const A = get("A"), B = get("B");
    const ins = await A.client.from("messages").insert({
      user_id: A.id,
      from_user_id: B.id, // not auth.uid()
      from_name: "forged",
      subject: "x",
      content: "x",
    });
    expect(ins.error).not.toBeNull(); // WITH CHECK (from_user_id = auth.uid())
  });

  it("a patient CANNOT read another patient's messages", async () => {
    const A = get("A"), B = get("B");
    const res = await A.client.from("messages").select("id").eq("user_id", B.id);
    expect(res.error).toBeNull();
    expect(res.data ?? []).toHaveLength(0);
  });
});
