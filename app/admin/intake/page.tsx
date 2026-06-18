import { createClient } from "@/libs/supabase/server";
import { Inbox } from "lucide-react";
import IntakeActions from "./IntakeActions";

export const metadata = { title: "Email Intake · Admin · SANAD" };
export const dynamic = "force-dynamic";

// Email access channel triage queue (SANADEE: patients can reach SANAD via
// platform, call centre, or email). Inbound emails that couldn't be matched
// to a patient land here for manual conversion or dismissal.
export default async function AdminEmailIntakePage() {
  const supabase = await createClient();

  const { data: intakes, error } = await supabase
    .from("email_intakes")
    .select("id, from_email, from_name, subject, body, status, created_at, case_id")
    .order("created_at", { ascending: false })
    .limit(100);

  const pending = (intakes || []).filter((i) => i.status === "pending");
  const resolved = (intakes || []).filter((i) => i.status !== "pending");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Email Intake</h1>
        <p className="text-sm text-slate-500 mt-1">
          Emails sent to SANAD that need triage. Convert a message into a case
          for a registered patient, or dismiss it.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
          {error.message.includes("email_intakes")
            ? "The email_intakes table is missing — run supabase/phase9-migration.sql first."
            : error.message}
        </div>
      )}

      {!error && pending.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center text-slate-500">
          <Inbox className="w-8 h-8 mx-auto mb-3 text-slate-300" />
          No pending email intakes.
        </div>
      ) : (
        <div className="space-y-4">
          {pending.map((intake) => (
            <div
              key={intake.id}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {intake.subject || "(no subject)"}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {intake.from_name ? `${intake.from_name} · ` : ""}
                    {intake.from_email} ·{" "}
                    {new Date(intake.created_at).toLocaleString()}
                  </div>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                  Pending
                </span>
              </div>
              {intake.body && (
                <p className="text-sm text-slate-600 whitespace-pre-wrap line-clamp-4 bg-slate-50 rounded-lg p-3">
                  {intake.body}
                </p>
              )}
              <IntakeActions intakeId={intake.id} fromEmail={intake.from_email} />
            </div>
          ))}
        </div>
      )}

      {resolved.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-slate-700 mb-3">
            Recently resolved
          </h2>
          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {resolved.slice(0, 20).map((intake) => (
              <div
                key={intake.id}
                className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-medium text-slate-800 truncate">
                    {intake.subject || "(no subject)"}
                  </span>
                  <span className="text-xs text-slate-400 ms-2">
                    {intake.from_email}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    intake.status === "converted"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {intake.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
