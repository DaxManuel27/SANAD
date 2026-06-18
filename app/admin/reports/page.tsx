import { createClient } from "@/libs/supabase/server";
import { DollarSign, TrendingUp, Users, FileText, Building2, Heart } from "lucide-react";
import ReportsCharts from "@/components/sanad/ReportsCharts";

export const metadata = { title: "Reports · Admin · SANAD" };

// Bucket raw case rows into monthly { month, total, completed } array for the chart
function bucketByMonth(
  rows: any[]
): { month: string; total: number; completed: number }[] {
  const buckets: Record<string, { total: number; completed: number }> = {};
  for (const row of rows) {
    const d = new Date(row.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (!buckets[key]) buckets[key] = { total: 0, completed: 0 };
    buckets[key].total++;
    if (row.status === "completed") buckets[key].completed++;
  }
  return Object.entries(buckets)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, v]) => {
      const [year, month] = key.split("-");
      const label = new Date(Number(year), Number(month) - 1).toLocaleString("en-US", {
        month: "short",
        year: "2-digit",
      });
      return { month: label, ...v };
    });
}

// Group caregiver case rows by doctor id, compute totals and completion rate
function groupCaregiverPerf(
  rows: any[]
): { id: string; name: string; total: number; completed: number; rate: string }[] {
  const map: Record<string, { name: string; total: number; completed: number }> = {};
  for (const row of rows) {
    const id = row.assigned_doctor_id;
    if (!id) continue;
    if (!map[id]) map[id] = { name: row.assigned_doctor_name || id, total: 0, completed: 0 };
    map[id].total++;
    if (row.status === "completed") map[id].completed++;
  }
  return Object.entries(map).map(([id, v]) => ({
    id,
    ...v,
    rate: v.total > 0 ? `${Math.round((v.completed / v.total) * 100)}%` : "0%",
  }));
}

export default async function AdminReportsPage() {
  const supabase = await createClient();

  // Case financials
  const { data: financials } = await supabase
    .from("case_financials")
    .select("*, cases(title, status, created_at, medical_condition)")
    .order("created_at", { ascending: false });

  const f = financials || [];

  const totalRevenue = f.reduce((s, x) => s + (x.sanadee_earned || 0), 0);
  const totalBilled = f.reduce((s, x) => s + (x.total_bill_amount || 0), 0);
  const paid = f.filter((x) => x.status === "paid");
  const pending = f.filter((x) => x.status === "pending");
  const invoiced = f.filter((x) => x.status === "invoiced");

  const byPayer = {
    self: f.filter((x) => x.payer_type === "self"),
    insurance: f.filter((x) => x.payer_type === "insurance"),
    charity: f.filter((x) => x.payer_type === "charity"),
  };

  // Cases stats
  const { count: totalCases } = await supabase.from("cases").select("*", { count: "exact", head: true });
  const { count: completedCases } = await supabase
    .from("cases")
    .select("*", { count: "exact", head: true })
    .eq("status", "completed");

  // Cases over time (last 12 months for chart)
  const { data: casesRaw } = await supabase
    .from("cases")
    .select("created_at, status")
    .gte("created_at", new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString());
  const casesOverTime = bucketByMonth(casesRaw || []);

  // Cases by channel (for bar chart)
  const casesByChannel = [
    { channel: "Self-Pay", count: byPayer.self.length },
    { channel: "Insurance", count: byPayer.insurance.length },
    { channel: "Charity", count: byPayer.charity.length },
  ];

  // Cases by intake channel (platform / email / call centre)
  const { data: intakeRaw } = await supabase.from("cases").select("intake_channel");
  const intakeCounts: Record<string, number> = { platform: 0, email: 0, call_centre: 0 };
  for (const r of intakeRaw || []) {
    const k = (r as any).intake_channel || "platform";
    intakeCounts[k] = (intakeCounts[k] || 0) + 1;
  }

  // Government TTT (Treatment Travel Abroad) cases
  const { count: tttCases } = await supabase
    .from("cases")
    .select("*", { count: "exact", head: true })
    .eq("is_travel_abroad", true);

  // Sponsor support by type (charity / corporate_sponsor / government)
  const { data: sponsorRaw } = await supabase.from("charity_support").select("sponsor_type");
  const sponsorCounts: Record<string, number> = { charity: 0, corporate_sponsor: 0, government: 0 };
  for (const r of sponsorRaw || []) {
    const k = (r as any).sponsor_type || "charity";
    sponsorCounts[k] = (sponsorCounts[k] || 0) + 1;
  }

  // Caregiver performance
  const { data: caregiverRaw } = await supabase
    .from("cases")
    .select("assigned_doctor_id, assigned_doctor_name, status")
    .not("assigned_doctor_id", "is", null);
  const caregiverPerf = groupCaregiverPerf(caregiverRaw || []);

  // Patient satisfaction feedback
  const { data: feedbackRaw } = await supabase
    .from("case_feedback")
    .select("caregiver_rating, care_quality_rating, created_at");

  const feedback = feedbackRaw || [];

  // SLA compliance (case_sla_events with target_hours)
  const { data: slaRaw } = await supabase
    .from("case_sla_events")
    .select("event_type, target_hours, completed_at, created_at")
    .not("target_hours", "is", null);

  function computeSlaCompliance(events: any[], eventType: string, targetHrs: number) {
    const relevant = (events || []).filter((e) => e.event_type === eventType || e.target_hours === targetHrs);
    if (!relevant.length) return null;
    const met = relevant.filter((e) => {
      if (!e.completed_at) return false;
      const elapsed = (new Date(e.completed_at).getTime() - new Date(e.created_at).getTime()) / 3600000;
      return elapsed <= targetHrs;
    });
    return { total: relevant.length, met: met.length, pct: Math.round((met.length / relevant.length) * 100) };
  }

  const slaData = {
    nurse24: computeSlaCompliance(slaRaw || [], "nurse_contact", 24),
    cm48: computeSlaCompliance(slaRaw || [], "cm_first_call", 48),
    guidance96: computeSlaCompliance(slaRaw || [], "cm_guidance", 96),
  };
  const avgCaregiverRating = feedback.length
    ? (feedback.reduce((s, f) => s + (f.caregiver_rating || 0), 0) / feedback.length).toFixed(1)
    : "—";
  const avgQualityRating = feedback.length
    ? (feedback.reduce((s, f) => s + (f.care_quality_rating || 0), 0) / feedback.length).toFixed(1)
    : "—";

  // Financial rows for CSV export
  const financialRows = f.map((fin: any) => ({
    case_title: fin.cases?.title || "—",
    payer_type: fin.payer_type,
    total_bill: fin.total_bill_amount?.toString() || "0",
    sanad_earned: fin.sanadee_earned?.toString() || "0",
    hco_earned: fin.hco_earned?.toString() || "0",
    status: fin.status,
  }));

  const formatAed = (n: number) =>
    n.toLocaleString("en-AE", { style: "currency", currency: "AED", maximumFractionDigits: 0 });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Revenue & Reports</h1>
        <p className="text-sm text-slate-500 mt-1">
          Financial overview across all cases and payer channels.
        </p>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard
          label="SANAD Earned"
          value={formatAed(totalRevenue)}
          icon={DollarSign}
          color="text-emerald-600"
          bg="bg-emerald-50"
        />
        <StatCard
          label="Total Billed"
          value={formatAed(totalBilled)}
          icon={TrendingUp}
          color="text-blue-600"
          bg="bg-blue-50"
        />
        <StatCard
          label="Paid Cases"
          value={paid.length.toString()}
          icon={FileText}
          color="text-slate-700"
          bg="bg-slate-100"
          sub={`of ${f.length} total`}
        />
        <StatCard
          label="Total Cases"
          value={(totalCases || 0).toString()}
          icon={FileText}
          color="text-indigo-600"
          bg="bg-indigo-50"
          sub={`${completedCases || 0} completed`}
        />
        <StatCard
          label="Avg Patient Rating"
          value={`${avgCaregiverRating} / 5`}
          icon={Users}
          color="text-amber-600"
          bg="bg-amber-50"
          sub={`${feedback.length} reviews`}
        />
        <StatCard
          label="Pending Invoices"
          value={(pending.length + invoiced.length).toString()}
          icon={FileText}
          color="text-amber-600"
          bg="bg-amber-50"
        />
      </div>

      {/* Channel Breakdown */}
      <div className="grid md:grid-cols-3 gap-4">
        <ChannelCard
          icon={Users}
          iconColor="text-blue-600"
          label="Self-Pay"
          count={byPayer.self.length}
          billed={byPayer.self.reduce((s, x) => s + (x.total_bill_amount || 0), 0)}
          earned={byPayer.self.reduce((s, x) => s + (x.sanadee_earned || 0), 0)}
        />
        <ChannelCard
          icon={Building2}
          iconColor="text-sky-600"
          label="Insurance"
          count={byPayer.insurance.length}
          billed={byPayer.insurance.reduce((s, x) => s + (x.total_bill_amount || 0), 0)}
          earned={byPayer.insurance.reduce((s, x) => s + (x.sanadee_earned || 0), 0)}
        />
        <ChannelCard
          icon={Heart}
          iconColor="text-rose-600"
          label="Charity"
          count={byPayer.charity.length}
          billed={byPayer.charity.reduce((s, x) => s + (x.total_bill_amount || 0), 0)}
          earned={byPayer.charity.reduce((s, x) => s + (x.sanadee_earned || 0), 0)}
        />
      </div>

      {/* Intake Channel Breakdown (platform / email / call centre) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900">Intake Channels</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            How patients reached SANAD (platform, email, toll-free call centre)
          </p>
        </div>
        <div className="grid grid-cols-3 divide-x divide-slate-100">
          {[
            { label: "Platform", value: intakeCounts.platform },
            { label: "Email", value: intakeCounts.email },
            { label: "Call Centre", value: intakeCounts.call_centre },
          ].map(({ label, value }) => (
            <div key={label} className="px-6 py-5">
              <p className="text-sm font-medium text-slate-700">{label}</p>
              <p className="text-3xl font-bold mt-2 text-slate-900">{value}</p>
              <p className="text-xs text-slate-400 mt-1">cases</p>
            </div>
          ))}
        </div>
      </div>

      {/* Sponsor types & Government TTT */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900">Funding Sponsors & TTT</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Support records by sponsor type, plus government treatment-travel-abroad cases
          </p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-slate-100">
          {[
            { label: "Charity", value: sponsorCounts.charity },
            { label: "Corporate Sponsor", value: sponsorCounts.corporate_sponsor },
            { label: "Government", value: sponsorCounts.government },
            { label: "TTT Cases (abroad)", value: tttCases || 0 },
          ].map(({ label, value }) => (
            <div key={label} className="px-6 py-5">
              <p className="text-sm font-medium text-slate-700">{label}</p>
              <p className="text-3xl font-bold mt-2 text-slate-900">{value}</p>
              <p className="text-xs text-slate-400 mt-1">records</p>
            </div>
          ))}
        </div>
      </div>

      {/* Charts + Caregiver Performance + CSV Export */}
      <ReportsCharts
        casesOverTime={casesOverTime}
        casesByChannel={casesByChannel}
        caregiverPerf={caregiverPerf}
        financialRows={financialRows}
      />

      {/* SLA Compliance */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900">SLA Compliance</h2>
          <p className="text-xs text-slate-500 mt-0.5">% of cases meeting required response time targets</p>
        </div>
        <div className="grid md:grid-cols-3 divide-x divide-slate-100">
          {[
            { label: "Nurse Contact", target: "within 24 hrs", data: slaData.nurse24 },
            { label: "CM First Call", target: "within 48 hrs", data: slaData.cm48 },
            { label: "CM Guidance", target: "within 96 hrs", data: slaData.guidance96 },
          ].map(({ label, target, data }) => (
            <div key={label} className="px-6 py-5">
              <p className="text-sm font-medium text-slate-700">{label}</p>
              <p className="text-xs text-slate-400 mt-0.5">{target}</p>
              {data ? (
                <>
                  <p className={`text-3xl font-bold mt-2 ${data.pct >= 80 ? "text-emerald-600" : data.pct >= 60 ? "text-amber-600" : "text-red-600"}`}>
                    {data.pct}%
                  </p>
                  <p className="text-xs text-slate-400 mt-1">{data.met} of {data.total} cases on time</p>
                  <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${data.pct >= 80 ? "bg-emerald-500" : data.pct >= 60 ? "bg-amber-400" : "bg-red-500"}`}
                      style={{ width: `${data.pct}%` }}
                    />
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-400 mt-2">No data yet</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Financials Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Case Financials</h2>
          <span className="text-xs text-slate-500">{f.length} records</span>
        </div>
        {f.length === 0 ? (
          <div className="py-16 text-center">
            <DollarSign className="w-10 h-10 mx-auto mb-3 text-slate-300" />
            <p className="text-slate-500 text-sm">No financial records yet</p>
            <p className="text-slate-400 text-xs mt-1">
              Admin creates case financials from the case review panel when closing cases
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3 font-semibold">Case</th>
                  <th className="px-4 py-3 font-semibold">Payer</th>
                  <th className="px-4 py-3 font-semibold">Total Bill</th>
                  <th className="px-4 py-3 font-semibold">SANAD Fee</th>
                  <th className="px-4 py-3 font-semibold">SANAD Earned</th>
                  <th className="px-4 py-3 font-semibold">HCO Earned</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {f.map((fin: any) => (
                  <tr key={fin.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 truncate max-w-[180px]">
                        {fin.cases?.title || "—"}
                      </p>
                      <p className="text-xs text-slate-400">
                        {fin.cases?.medical_condition || ""}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                        fin.payer_type === "self" ? "bg-blue-100 text-blue-700" :
                        fin.payer_type === "insurance" ? "bg-sky-100 text-sky-700" :
                        "bg-rose-100 text-rose-700"
                      }`}>
                        {fin.payer_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {fin.total_bill_amount ? formatAed(fin.total_bill_amount) : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500">{fin.sanadee_fee_pct}%</td>
                    <td className="px-4 py-3 font-mono text-emerald-700 font-semibold">
                      {fin.sanadee_earned ? formatAed(fin.sanadee_earned) : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {fin.hco_earned ? formatAed(fin.hco_earned) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                        fin.status === "paid" ? "bg-emerald-100 text-emerald-700" :
                        fin.status === "invoiced" ? "bg-blue-100 text-blue-700" :
                        "bg-yellow-100 text-yellow-700"
                      }`}>
                        {fin.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, bg, sub }: {
  label: string; value: string; icon: any; color: string; bg: string; sub?: string;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${bg}`}>
          <Icon className={`w-4 h-4 ${color}`} />
        </div>
      </div>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  );
}

function ChannelCard({ icon: Icon, iconColor, label, count, billed, earned }: {
  icon: any; iconColor: string; label: string; count: number; billed: number; earned: number;
}) {
  const formatAed = (n: number) =>
    n.toLocaleString("en-AE", { style: "currency", currency: "AED", maximumFractionDigits: 0 });

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Icon className={`w-5 h-5 ${iconColor}`} />
        <h3 className="font-semibold text-slate-800">{label}</h3>
        <span className="ml-auto text-xs text-slate-500">{count} cases</span>
      </div>
      <div className="space-y-2 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Total billed</span>
          <span className="font-mono">{formatAed(billed)}</span>
        </div>
        <div className="flex justify-between font-semibold">
          <span className="text-slate-700">SANAD earned</span>
          <span className="text-emerald-600 font-mono">{formatAed(earned)}</span>
        </div>
        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full"
            style={{ width: billed > 0 ? `${Math.min((earned / billed) * 100, 100)}%` : "0%" }}
          />
        </div>
      </div>
    </div>
  );
}
