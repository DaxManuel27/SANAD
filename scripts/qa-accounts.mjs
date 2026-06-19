// Temporary QA accounts for the responsive-QA sweep of the staff portals.
//   node --env-file=.env.local scripts/qa-accounts.mjs create
//   node --env-file=.env.local scripts/qa-accounts.mjs delete
//
// Creates one throwaway account per staff role (or removes them). Reversible.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE URL or SERVICE_ROLE_KEY env");
  process.exit(1);
}
const admin = createClient(url, key, { auth: { persistSession: false } });

const PASSWORD = "QaSweep!2026";
const ACCOUNTS = [
  { email: "qa-admin@sanad.test", role: "admin", name: "QA Admin" },
  { email: "qa-caregiver@sanad.test", role: "caregiver", name: "QA Caregiver" },
  { email: "qa-nurse@sanad.test", role: "nurse", name: "QA Nurse" },
  { email: "qa-cm@sanad.test", role: "case_manager", name: "QA Case Manager" },
  { email: "qa-charity@sanad.test", role: "charity", name: "QA Charity" },
  { email: "qa-insurance@sanad.test", role: "insurance_company", name: "QA Insurer" },
];

async function findUserByEmail(email) {
  // paginate listUsers until found
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const u = data.users.find((x) => x.email === email);
    if (u) return u;
    if (data.users.length < 200) break;
  }
  return null;
}

async function create() {
  for (const a of ACCOUNTS) {
    let user = await findUserByEmail(a.email);
    if (!user) {
      const { data, error } = await admin.auth.admin.createUser({
        email: a.email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: a.name, role: a.role },
      });
      if (error) { console.error(`create ${a.email}:`, error.message); continue; }
      user = data.user;
    }
    // The handle_new_user trigger seeds role='patient'; upsert the real role.
    const profile = {
      id: user.id,
      full_name: a.name,
      role: a.role,
    };
    const { error: pErr } = await admin.from("profiles").upsert(profile);
    if (pErr) console.error(`profile ${a.email}:`, pErr.message);
    else console.log(`ready: ${a.email}  (${a.role})  pw=${PASSWORD}`);
  }
}

async function del() {
  for (const a of ACCOUNTS) {
    const user = await findUserByEmail(a.email);
    if (!user) { console.log(`absent: ${a.email}`); continue; }
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) console.error(`delete ${a.email}:`, error.message);
    else console.log(`deleted: ${a.email}`);
  }
}

const mode = process.argv[2];
if (mode === "create") await create();
else if (mode === "delete") await del();
else { console.error("usage: qa-accounts.mjs create|delete"); process.exit(1); }
