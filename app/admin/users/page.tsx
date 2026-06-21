import { createClient } from "@/libs/supabase/server";
import { Search } from "lucide-react";
import RoleSwitcher from "./RoleSwitcher";
import CreateUserButton from "./CreateUserButton";
import CaregiverVerifyToggle from "./CaregiverVerifyToggle";

export const metadata = { title: "Users · Admin · SANAD" };

type SearchParams = { q?: string; role?: string };

export default async function AdminUsersPage({
  searchParams: spP,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const searchParams = await spP;
  const supabase = await createClient();

  let query = supabase
    .from("profiles")
    // Disambiguate the embed: caregiver_profiles has two FKs to profiles
    // (user_id + verified_by); use the user_id relationship explicitly.
    .select("id, full_name, phone, role, created_at, profile_complete, caregiver_profiles!user_id(verified_at)")
    .order("created_at", { ascending: false })
    .limit(200);

  if (searchParams.role && searchParams.role !== "all") {
    query = query.eq("role", searchParams.role);
  }
  if (searchParams.q) {
    query = query.ilike("full_name", `%${searchParams.q}%`);
  }

  const { data: profiles, error } = await query;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Users</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage every account on the platform. Patients self-register;
            caregivers and charities are created here.
          </p>
        </div>
        <CreateUserButton />
      </div>

      <form
        method="GET"
        className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-xl p-3"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            name="q"
            defaultValue={searchParams.q || ""}
            placeholder="Search by name…"
            className="w-full h-10 pl-10 pr-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
          />
        </div>
        <select
          name="role"
          defaultValue={searchParams.role || "all"}
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
        >
          <option value="all">All roles</option>
          <option value="patient">Patients</option>
          <option value="caregiver">Caregivers</option>
          <option value="charity">Charities</option>
          <option value="case_manager">Case Managers</option>
          <option value="nurse">Nurses</option>
          <option value="insurance_company">Insurance Companies</option>
          <option value="admin">Admins</option>
        </select>
        <button
          type="submit"
          className="h-10 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
        >
          Filter
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 font-semibold">Profile</th>
                <th className="px-4 py-3 font-semibold">Verify</th>
                <th className="px-4 py-3 font-semibold w-48">Change role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {error && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-red-600">
                    {error.message}
                  </td>
                </tr>
              )}
              {!error && (!profiles || profiles.length === 0) && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    No users match your filters.
                  </td>
                </tr>
              )}
              {profiles?.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {p.full_name || "—"}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {p.id.slice(0, 8)}…
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <RoleBadge role={p.role} />
                  </td>
                  <td className="px-4 py-3 text-slate-700">{p.phone || "—"}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.created_at
                      ? new Date(p.created_at).toLocaleDateString()
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-blue-500"
                          style={{
                            width: `${Math.max(p.profile_complete || 0, 2)}%`,
                          }}
                        />
                      </div>
                      <span className="text-xs text-slate-500 font-mono">
                        {p.profile_complete || 0}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {p.role === "caregiver" ? (
                      <CaregiverVerifyToggle
                        userId={p.id}
                        isVerified={!!(p as any).caregiver_profiles?.verified_at}
                      />
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <RoleSwitcher userId={p.id} currentRole={p.role} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function RoleBadge({ role }: { role: string | null }) {
  const map: Record<string, string> = {
    patient: "bg-blue-100 text-blue-700",
    caregiver: "bg-emerald-100 text-emerald-700",
    charity: "bg-rose-100 text-rose-700",
    case_manager: "bg-indigo-100 text-indigo-700",
    nurse: "bg-teal-100 text-teal-700",
    insurance_company: "bg-sky-100 text-sky-700",
    admin: "bg-slate-900 text-white",
  };
  return (
    <span
      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-full ${
        map[role || "patient"] || map.patient
      }`}
    >
      {role || "patient"}
    </span>
  );
}
