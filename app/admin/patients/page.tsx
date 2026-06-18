import { createClient } from "@/libs/supabase/server";
import Link from "next/link";
import { Search, ArrowRight, UserCheck } from "lucide-react";

export const metadata = { title: "Patients · Admin · SANAD" };

type SearchParams = { q?: string; emirate?: string };

export default async function AdminPatientsPage({
  searchParams: spP,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const searchParams = await spP;
  const supabase = await createClient();

  let query = supabase
    .from("profiles")
    .select("id, full_name, phone, gender, nationality, emirate, date_of_birth, profile_complete, created_at, registered_by_charity_id")
    .eq("role", "patient")
    .order("created_at", { ascending: false })
    .limit(300);

  if (searchParams.q) {
    query = query.or(
      `full_name.ilike.%${searchParams.q}%,phone.ilike.%${searchParams.q}%,nationality.ilike.%${searchParams.q}%`
    );
  }
  if (searchParams.emirate && searchParams.emirate !== "all") {
    query = query.eq("emirate", searchParams.emirate);
  }

  const { data: patients, error } = await query;

  const EMIRATES = ["Abu Dhabi", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Patients</h1>
        <p className="text-sm text-slate-500 mt-1">
          View and manage all registered patient profiles.
        </p>
      </div>

      {/* Search & Filter */}
      <form
        method="GET"
        className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-xl p-3"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            name="q"
            defaultValue={searchParams.q || ""}
            placeholder="Search by name, phone, or nationality…"
            className="w-full h-10 pl-10 pr-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
          />
        </div>
        <select
          name="emirate"
          defaultValue={searchParams.emirate || "all"}
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
        >
          <option value="all">All Emirates</option>
          {EMIRATES.map((e) => (
            <option key={e} value={e}>{e}</option>
          ))}
        </select>
        <button
          type="submit"
          className="h-10 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
        >
          Filter
        </button>
      </form>

      {/* Patient count */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <UserCheck className="w-4 h-4" />
        {patients?.length ?? 0} patient{patients?.length !== 1 ? "s" : ""}
        {searchParams.q ? ` matching "${searchParams.q}"` : ""}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Demographics</th>
                <th className="px-4 py-3 font-semibold">Location</th>
                <th className="px-4 py-3 font-semibold">Profile</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 font-semibold w-12"></th>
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
              {!error && (!patients || patients.length === 0) && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    No patients found.
                  </td>
                </tr>
              )}
              {patients?.map((p: any) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {p.full_name || "—"}
                    </div>
                    <div className="text-xs text-slate-400 font-mono mt-0.5">
                      {p.id.slice(0, 8)}…
                    </div>
                    {p.registered_by_charity_id && (
                      <span className="mt-1 inline-block text-[10px] font-semibold bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded-full">
                        Via Charity
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.phone || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div className="capitalize">{p.gender || "—"}</div>
                    {p.date_of_birth && (
                      <div className="text-xs text-slate-400">
                        {new Date(p.date_of_birth).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                      </div>
                    )}
                    {p.nationality && (
                      <div className="text-xs text-slate-500 mt-0.5">{p.nationality}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.emirate || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-blue-500"
                          style={{ width: `${Math.max(p.profile_complete || 0, 2)}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-500 font-mono">
                        {p.profile_complete || 0}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs">
                    {p.created_at ? new Date(p.created_at).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/patients/${p.id}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </Link>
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
