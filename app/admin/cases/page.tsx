import { createClient } from "@/libs/supabase/server";
import Link from "next/link";
import { ArrowRight, Search, ClipboardList, Heart } from "lucide-react";

export const metadata = { title: "Cases · Admin · SANAD" };

type SearchParams = { q?: string; status?: string; urgency?: string; view?: string; icd?: string };

export default async function AdminCasesPage({
  searchParams: spP,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const searchParams = await spP;
  const supabase = await createClient();
  const view = searchParams.view || "all";

  let query = supabase
    .from("cases")
    .select(
      "id, case_number, title, status, urgency_level, medical_condition, assigned_doctor_name, created_at, user_id, needs_charity_matching, payment_type, affordability_level, case_type, referral_source"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  // Apply view filter
  if (view === "review") {
    query = query.in("status", ["pending", "under_review", "external_review"]);
  } else if (view === "charity") {
    query = query.eq("needs_charity_matching", true);
  } else {
    if (searchParams.status && searchParams.status !== "all")
      query = query.eq("status", searchParams.status);
  }

  if (searchParams.urgency && searchParams.urgency !== "all")
    query = query.eq("urgency_level", searchParams.urgency);
  if (searchParams.icd && searchParams.icd !== "all")
    query = query.eq("icd_code", searchParams.icd);
  if (searchParams.q)
    query = query.or(
      `title.ilike.%${searchParams.q}%,case_number.ilike.%${searchParams.q}%,medical_condition.ilike.%${searchParams.q}%`
    );

  const { data: cases, error } = await query;

  // Counts for tabs
  const { count: reviewCount } = await supabase
    .from("cases")
    .select("*", { count: "exact", head: true })
    .in("status", ["pending", "under_review", "external_review"]);

  const { count: charityCount } = await supabase
    .from("cases")
    .select("*", { count: "exact", head: true })
    .eq("needs_charity_matching", true);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Cases</h1>
          <p className="text-sm text-slate-500 mt-1">
            Review patient cases, assign caregivers, and manage charity referrals.
          </p>
        </div>
        <Link
          href="/admin/cases/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors shrink-0"
        >
          New case (HCO referral)
        </Link>
      </div>

      {/* View Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-0">
        {[
          { key: "all", label: "All Cases" },
          { key: "review", label: `Review Queue${reviewCount ? ` (${reviewCount})` : ""}`, icon: <ClipboardList className="w-3.5 h-3.5" /> },
          { key: "charity", label: `Charity Needed${charityCount ? ` (${charityCount})` : ""}`, icon: <Heart className="w-3.5 h-3.5" /> },
        ].map((tab) => (
          <Link
            key={tab.key}
            href={`/admin/cases?view=${tab.key}`}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              view === tab.key
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab.icon}
            {tab.label}
          </Link>
        ))}
      </div>

      {/* Search & Filters */}
      <form
        method="GET"
        className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-xl p-3"
      >
        <input type="hidden" name="view" value={view} />
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            name="q"
            defaultValue={searchParams.q || ""}
            placeholder="Search by title, condition or case #…"
            className="w-full h-10 pl-10 pr-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
          />
        </div>
        {view === "all" && (
          <select
            name="status"
            defaultValue={searchParams.status || "all"}
            className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="under_review">Under Review</option>
            <option value="external_review">External Review</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        )}
        <select
          name="urgency"
          defaultValue={searchParams.urgency || "all"}
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
        >
          <option value="all">All urgency</option>
          <option value="preventive">Preventive</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="emergency">Emergency</option>
        </select>
        <select
          name="icd"
          defaultValue={searchParams.icd || "all"}
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
        >
          <option value="all">All ICD categories</option>
          <option value="01">01 — Infectious/Parasitic</option>
          <option value="02">02 — Neoplasms</option>
          <option value="05">05 — Endocrine/Metabolic (Diabetes)</option>
          <option value="06">06 — Mental/Behavioural</option>
          <option value="08">08 — Nervous system</option>
          <option value="11">11 — Circulatory system</option>
          <option value="12">12 — Respiratory system</option>
          <option value="13">13 — Digestive system</option>
          <option value="14">14 — Skin</option>
          <option value="15">15 — Musculoskeletal</option>
          <option value="16">16 — Genitourinary</option>
        </select>
        <button
          type="submit"
          className="h-10 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
        >
          Filter
        </button>
      </form>

      {/* Review queue banner */}
      {view === "review" && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
          <ClipboardList className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <p className="font-medium text-blue-900">Review Queue</p>
            <p className="text-sm text-blue-700">
              These cases need SANAD staff review before being assigned to a caregiver. Click a case to start reviewing.
            </p>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 font-semibold">Case</th>
                <th className="px-4 py-3 font-semibold">Condition</th>
                <th className="px-4 py-3 font-semibold">Assigned</th>
                <th className="px-4 py-3 font-semibold">Urgency</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Flags</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3 font-semibold w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {error && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-red-600">
                    {error.message}
                  </td>
                </tr>
              )}
              {!error && (!cases || cases.length === 0) && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    No cases match these filters.
                  </td>
                </tr>
              )}
              {cases?.map((c: any) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 truncate max-w-[260px]">
                      {c.title || "(untitled)"}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {c.case_number || c.id.slice(0, 8)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700 max-w-[180px]">
                    <div className="truncate">{c.medical_condition || "—"}</div>
                    {c.icd_code && (
                      <span className="text-[10px] font-mono bg-slate-100 text-slate-500 px-1 rounded">
                        ICD-{c.icd_code}
                      </span>
                    )}
                    {c.case_category === "er" && (
                      <span className="text-[10px] font-semibold bg-red-100 text-red-700 px-1.5 rounded ml-1">ER</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {c.assigned_doctor_name || (
                      <span className="text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                        Unassigned
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <UrgencyBadge level={c.urgency_level} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 flex-wrap">
                      {c.needs_charity_matching && (
                        <span className="text-[10px] font-semibold bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full">
                          Charity
                        </span>
                      )}
                      {c.affordability_level === "none" && (
                        <span className="text-[10px] font-semibold bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
                          No funds
                        </span>
                      )}
                      {c.affordability_level === "partial" && (
                        <span className="text-[10px] font-semibold bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full">
                          Partial
                        </span>
                      )}
                      {c.case_type === "chronic" && (
                        <span className="text-[10px] font-semibold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                          Chronic
                        </span>
                      )}
                      {c.referral_source === "hco" && (
                        <span className="text-[10px] font-semibold bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full">
                          HCO referral
                        </span>
                      )}
                      {c.referral_source === "email" && (
                        <span className="text-[10px] font-semibold bg-cyan-100 text-cyan-700 px-2 py-0.5 rounded-full">
                          Email intake
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs">
                    {new Date(c.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/cases/${c.id}`}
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

function UrgencyBadge({ level }: { level: string | null }) {
  if (!level) return <span className="text-slate-400">—</span>;
  const map: Record<string, string> = {
    preventive: "bg-emerald-100 text-emerald-700",
    low: "bg-slate-100 text-slate-600",
    medium: "bg-amber-100 text-amber-700",
    high: "bg-orange-100 text-orange-700",
    emergency: "bg-red-100 text-red-700",
  };
  return (
    <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${map[level] || map.low}`}>
      {level}
    </span>
  );
}

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-slate-400">—</span>;
  const map: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-700",
    under_review: "bg-blue-100 text-blue-700",
    external_review: "bg-purple-100 text-purple-700",
    active: "bg-emerald-100 text-emerald-700",
    completed: "bg-slate-100 text-slate-600",
    cancelled: "bg-red-100 text-red-700",
  };
  return (
    <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${map[status] || map.pending}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}
