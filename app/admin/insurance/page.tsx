import { createClient } from "@/libs/supabase/server";
import { Building2, Users, FileText, Clock } from "lucide-react";
import CreateUserButton from "@/app/admin/users/CreateUserButton";
import ApproveInsuranceButton from "./ApproveInsuranceButton";
import Link from "next/link";

export const metadata = { title: "Insurance Partners · Admin · SANAD" };

export default async function AdminInsurancePage() {
  const supabase = await createClient();

  // Fetch pending approval insurance companies
  const { data: pendingInsurers } = await supabase
    .from("profiles")
    .select("id, full_name, phone, created_at")
    .eq("role", "insurance_company")
    .eq("registration_status", "pending_approval")
    .order("created_at", { ascending: false });

  // Fetch all active insurance company accounts
  const { data: insurers, error } = await supabase
    .from("profiles")
    .select("id, full_name, phone, created_at")
    .eq("role", "insurance_company")
    .neq("registration_status", "pending_approval")
    .order("full_name");

  // For each insurer fetch agreement + case counts
  const insurerIds = (insurers || []).map((i: any) => i.id);

  let agreementCounts: Record<string, number> = {};
  let caseCounts: Record<string, number> = {};

  if (insurerIds.length > 0) {
    const { data: agreements } = await supabase
      .from("insurance_agreements")
      .select("insurance_company_id")
      .in("insurance_company_id", insurerIds);

    const { data: cases } = await supabase
      .from("cases")
      .select("insurance_company_id")
      .in("insurance_company_id", insurerIds);

    (agreements || []).forEach((a: any) => {
      agreementCounts[a.insurance_company_id] = (agreementCounts[a.insurance_company_id] || 0) + 1;
    });
    (cases || []).forEach((c: any) => {
      caseCounts[c.insurance_company_id] = (caseCounts[c.insurance_company_id] || 0) + 1;
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Insurance Partners</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage insurance company accounts, member agreements, and case linkages.
          </p>
        </div>
        <CreateUserButton />
      </div>

      {/* Pending Approvals */}
      {(pendingInsurers || []).length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 flex items-center gap-2 border-b border-amber-200">
            <Clock className="w-4 h-4 text-amber-600" />
            <h2 className="text-sm font-semibold text-amber-800">Pending Approval ({(pendingInsurers || []).length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-amber-100">
                <tr className="text-left text-xs uppercase tracking-wider text-amber-700">
                  <th className="px-4 py-2.5 font-semibold">Company</th>
                  <th className="px-4 py-2.5 font-semibold">Phone</th>
                  <th className="px-4 py-2.5 font-semibold">Registered</th>
                  <th className="px-4 py-2.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100">
                {(pendingInsurers || []).map((ins: any) => (
                  <tr key={ins.id} className="bg-white">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{ins.full_name || "—"}</p>
                      <p className="text-xs text-slate-400 font-mono">{ins.id.slice(0, 8)}…</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{ins.phone || "—"}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {ins.created_at ? new Date(ins.created_at).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <ApproveInsuranceButton userId={ins.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-sm text-slate-500">Insurance Partners</p>
          <p className="text-2xl font-bold text-sky-600">{(insurers || []).length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-sm text-slate-500">Total Members</p>
          <p className="text-2xl font-bold text-emerald-600">
            {Object.values(agreementCounts).reduce((s, n) => s + n, 0)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-sm text-slate-500">Linked Cases</p>
          <p className="text-2xl font-bold text-indigo-600">
            {Object.values(caseCounts).reduce((s, n) => s + n, 0)}
          </p>
        </div>
      </div>

      {/* Insurers Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 font-semibold">Company</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Members</th>
                <th className="px-4 py-3 font-semibold">Linked Cases</th>
                <th className="px-4 py-3 font-semibold">Since</th>
                <th className="px-4 py-3 font-semibold">Portal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {error && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-red-600">{error.message}</td>
                </tr>
              )}
              {!error && (!insurers || insurers.length === 0) && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <Building2 className="w-10 h-10 text-slate-300" />
                      <p className="text-slate-500">No insurance partners yet</p>
                      <p className="text-sm text-slate-400">
                        Create a user with the <code className="font-mono">insurance_company</code> role using the button above
                      </p>
                    </div>
                  </td>
                </tr>
              )}
              {insurers?.map((ins: any) => (
                <tr key={ins.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-sky-100 flex items-center justify-center flex-shrink-0">
                        <Building2 className="w-4 h-4 text-sky-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{ins.full_name || "—"}</p>
                        <p className="text-xs text-slate-400 font-mono">{ins.id.slice(0, 8)}…</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{ins.phone || "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {agreementCounts[ins.id] || 0}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      {caseCounts[ins.id] || 0}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-xs">
                    {ins.created_at ? new Date(ins.created_at).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/insurance-portal`}
                      className="text-xs text-sky-600 hover:text-sky-800 font-medium"
                    >
                      View portal →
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
