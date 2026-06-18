import { createClient } from "@/libs/supabase/server";
import Link from "next/link";
import { HeartHandshake } from "lucide-react";
import CharityActions from "./CharityActions";

export const metadata = { title: "Charity matching · Admin · SANAD" };

export default async function AdminCharityPage() {
  const supabase = await createClient();

  // Cases needing charity review: payment_method = 'charity' OR status = 'pending'.
  const { data: cases, error } = await supabase
    .from("cases")
    .select(
      "id, case_number, title, medical_condition, status, urgency_level, payment_method, created_at, user_id"
    )
    .or("payment_method.eq.charity,status.eq.pending")
    .order("created_at", { ascending: false })
    .limit(100);

  const { data: charities } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "charity")
    .order("full_name");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Charity matching</h1>
        <p className="text-sm text-slate-500 mt-1">
          Review eligible patient cases and approve charity sponsorships.
        </p>
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
          <HeartHandshake className="w-5 h-5 text-white" />
        </div>
        <div className="text-sm text-blue-900">
          Cases listed below either selected{" "}
          <span className="font-semibold">charity</span> as their payment
          method or are{" "}
          <span className="font-semibold">in review</span>. Approve a match to
          flag the case as sponsored.
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
          {error.message}
        </div>
      )}

      {!error && (!cases || cases.length === 0) ? (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center text-slate-500">
          No cases need charity review right now.
        </div>
      ) : (
        <div className="space-y-3">
          {cases?.map((c: any) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-semibold text-slate-900">
                      {c.title || "(untitled case)"}
                    </h3>
                    <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      {c.case_number || c.id.slice(0, 8)}
                    </span>
                    <UrgencyBadge level={c.urgency_level} />
                  </div>
                  <div className="mt-1.5 text-sm text-slate-600 line-clamp-2 max-w-2xl">
                    {c.medical_condition || "—"}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                    <span>
                      Status:{" "}
                      <span className="font-semibold text-slate-700 capitalize">
                        {(c.status || "submitted").replace(/_/g, " ")}
                      </span>
                    </span>
                    <span>
                      Payment:{" "}
                      <span className="font-semibold text-slate-700 capitalize">
                        {c.payment_method || "—"}
                      </span>
                    </span>
                    <span>
                      Submitted: {new Date(c.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2 w-full sm:w-72 flex-shrink-0">
                  <CharityActions
                    caseId={c.id}
                    charities={charities || []}
                  />
                  <Link
                    href={`/cases/${c.id}`}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 text-center"
                  >
                    Open case →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function UrgencyBadge({ level }: { level: string | null }) {
  if (!level) return null;
  const map: Record<string, string> = {
    preventive: "bg-emerald-100 text-emerald-700",
    low: "bg-slate-100 text-slate-600",
    medium: "bg-amber-100 text-amber-700",
    high: "bg-orange-100 text-orange-700",
    emergency: "bg-red-100 text-red-700",
  };
  return (
    <span
      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
        map[level] || map.low
      }`}
    >
      {level}
    </span>
  );
}
