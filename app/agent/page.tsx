import { createClient } from "@/libs/supabase/server";
import Link from "next/link";
import { PhoneCall, Inbox } from "lucide-react";
import LogCallForm from "./LogCallForm";

export const metadata = { title: "Call Centre · SANAD" };
export const dynamic = "force-dynamic";

// Call-centre agent console (SANADEE: toll-free number is one of the three
// patient access channels alongside the platform and email). Agents log
// inbound calls as cases on behalf of patients.
export default async function AgentPage() {
  const supabase = await createClient();

  const { data: cases } = await supabase
    .from("cases")
    .select("id, title, status, urgency_level, created_at, profiles!cases_user_id_fkey(full_name)")
    .eq("intake_channel", "call_centre")
    .order("created_at", { ascending: false })
    .limit(50);

  const rows = cases || [];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <PhoneCall className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Call Centre</h1>
              <p className="text-sm text-slate-500">
                Log inbound calls to the toll-free line as cases.
              </p>
            </div>
          </div>
          <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-700">
            Dashboard
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <LogCallForm />

        <div>
          <h2 className="text-sm font-semibold text-slate-700 mb-3">
            Recent call-centre cases
          </h2>
          {rows.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white py-16 text-center text-slate-500">
              <Inbox className="w-8 h-8 mx-auto mb-3 text-slate-300" />
              No call-centre cases logged yet.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
              {rows.map((c: any) => (
                <Link
                  key={c.id}
                  href={`/cases/${c.id}`}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-sm hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-800 truncate">{c.title}</div>
                    <div className="text-xs text-slate-400">
                      {c.profiles?.full_name || "Patient"} ·{" "}
                      {new Date(c.created_at).toLocaleString()}
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    {c.status?.replace(/_/g, " ")}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
