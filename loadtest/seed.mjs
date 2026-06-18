// Seed synthetic users (+ one case each) for load testing.
//
// RUN AGAINST STAGING ONLY. Uses the service-role key to create auth users via
// the Supabase Admin API. Never point this at production.
//
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node loadtest/seed.mjs
//
// Env (all optional except the two URLs/keys):
//   LOADTEST_POOL=50            how many users to create
//   LOADTEST_PASSWORD=LoadTest123!
//   LOADTEST_USER_PREFIX=loadtest   -> loadtest+0@loadtest.local ...
//
// Cleanup later with: node loadtest/seed.mjs --delete

import { createClient } from "@supabase/supabase-js";

const URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const POOL = parseInt(process.env.LOADTEST_POOL || "50", 10);
const PASSWORD = process.env.LOADTEST_PASSWORD || "LoadTest123!";
const PREFIX = process.env.LOADTEST_USER_PREFIX || "loadtest";
const DELETE = process.argv.includes("--delete");

if (!URL || !SERVICE_KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (staging!).");
  process.exit(1);
}
if (/\bprod\b/i.test(URL)) {
  console.error("Refusing to run: URL looks like production. Use staging.");
  process.exit(1);
}

const admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false } });
const email = (i) => `${PREFIX}+${i}@loadtest.local`;

async function listLoadtestUsers() {
  const found = [];
  let page = 1;
  // paginate through auth users
  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    found.push(...data.users.filter((u) => u.email?.startsWith(`${PREFIX}+`)));
    if (data.users.length < 200) break;
    page++;
  }
  return found;
}

async function destroy() {
  const users = await listLoadtestUsers();
  console.log(`Deleting ${users.length} loadtest users...`);
  for (const u of users) await admin.auth.admin.deleteUser(u.id); // cases cascade via FK
  console.log("Done.");
}

// Create one user (+ a case). Returns 'created' | 'exists' | 'error'.
async function createOne(i) {
  const { data, error } = await admin.auth.admin.createUser({
    email: email(i),
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: `Load Test ${i}`, phone: `+9715${String(i).padStart(7, "0")}` },
  });
  if (error) {
    if (/already/i.test(error.message)) return "exists";
    console.warn(`user ${i}:`, error.message);
    return "error";
  }
  // Give each user a case so read/realtime scenarios have data.
  const { error: caseErr } = await admin.from("cases").insert({
    user_id: data.user.id,
    title: `Load test case ${i}`,
    medical_condition: "load-test",
    detailed_description: "Synthetic case for load testing.",
    urgency_level: "low",
    status: "pending",
  });
  if (caseErr) console.warn(`case ${i}:`, caseErr.message);
  return "created";
}

async function seed() {
  const CONC = parseInt(process.env.LOADTEST_CONCURRENCY || "10", 10);
  console.log(`Seeding ${POOL} users against ${URL} (concurrency ${CONC}) ...`);
  let created = 0, exists = 0;
  for (let start = 0; start < POOL; start += CONC) {
    const batch = [];
    for (let i = start; i < Math.min(start + CONC, POOL); i++) batch.push(createOne(i));
    const results = await Promise.all(batch);
    created += results.filter((r) => r === "created").length;
    exists += results.filter((r) => r === "exists").length;
    console.log(`  ${Math.min(start + CONC, POOL)}/${POOL} done (created ${created}, existing ${exists})`);
  }
  console.log(`Done — created ${created}, already existed ${exists}. Login: ${email(0)} .. ${email(POOL - 1)} / ${PASSWORD}`);
}

(DELETE ? destroy() : seed()).catch((e) => {
  console.error(e);
  process.exit(1);
});
