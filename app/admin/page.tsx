import { ReactNode } from "react";
import Link from "next/link";
import { createClient } from "@/libs/supabase/server";
import {
  Users,
  ClipboardList,
  Stethoscope,
  HeartHandshake,
  TrendingUp,
  ArrowRight,
  AlarmClock,
} from "lucide-react";

export const metadata = { title: "Admin · SANAD" };

async function getStats() {
  const supabase = await createClient();

  const [
    { count: usersCount },
    { count: patientsCount },
    { count: caregiversCount },
    { count: charitiesCount },
    { count: casesCount },
    { count: openCasesCount },
    { count: providersCount },
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "patient"),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "caregiver"),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "charity"),
    supabase.from("cases").select("*", { count: "exact", head: true }),
    supabase
      .from("cases")
      .select("*", { count: "exact", head: true })
      .in("status", ["pending", "active"]),
    supabase.from("providers").select("*", { count: "exact", head: true }),
  ]);

  const { data: recentCases } = await supabase
    .from("cases")
    .select("id, case_number, title, status, urgency_level, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  const { data: overdueFollowUps } = await supabase
    .from("follow_ups")
    .select("id, case_id, scheduled_at, type, notes, cases(title)")
    .eq("status", "pending")
    .lte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(10);

  return {
    usersCount: usersCount ?? 0,
    patientsCount: patientsCount ?? 0,
    caregiversCount: caregiversCount ?? 0,
    charitiesCount: charitiesCount ?? 0,
    casesCount: casesCount ?? 0,
    openCasesCount: openCasesCount ?? 0,
    providersCount: providersCount ?? 0,
    recentCases: recentCases ?? [],
    overdueFollowUps: overdueFollowUps ?? [],
  };
}

export default async function AdminOverview() {
  const s = await getStats();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Overview</h1>
        <p className="text-sm text-slate-500 mt-1">
          Operational snapshot across SANAD users, cases & providers.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total users"
          value={s.usersCount}
          icon={Users}
          accent="blue"
          href="/admin/users"
        />
        <StatCard
          label="Active cases"
          value={s.openCasesCount}
          icon={ClipboardList}
          accent="emerald"
          sub={`${s.casesCount} total`}
          href="/admin/cases"
        />
        <StatCard
          label="Providers"
          value={s.providersCount}
          icon={Stethoscope}
          accent="cyan"
          href="/admin/providers"
        />
        <StatCard
          label="Charities"
          value={s.charitiesCount}
          icon={HeartHandshake}
          accent="rose"
          href="/admin/charity"
        />
      </div>

      {/* Overdue Follow-ups Banner */}
      {s.overdueFollowUps.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-3 mb-3">
            <AlarmClock className="w-5 h-5 text-amber-600" />
            <h3 className="font-semibold text-amber-900">
              {s.overdueFollowUps.length} Overdue Follow-up{s.overdueFollowUps.length !== 1 ? "s" : ""}
            </h3>
            <Link
              href="/admin/cases"
              className="ml-auto text-xs text-amber-700 hover:text-amber-900 font-semibold"
            >
              View cases →
            </Link>
          </div>
          <ul className="space-y-1.5">
            {s.overdueFollowUps.slice(0, 5).map((fu: any) => (
              <li key={fu.id} className="flex items-center gap-3 text-sm">
                <span className="text-amber-700 font-medium truncate">
                  {(fu.cases as any)?.title || "Case"}
                </span>
                <span className="text-amber-500 text-xs flex-shrink-0">
                  {fu.type} · due {new Date(fu.scheduled_at).toLocaleDateString()}
                </span>
                {fu.notes && (
                  <span className="text-amber-600 text-xs truncate hidden md:block">{fu.notes}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-4">
        <Card>
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-slate-400" />
            User mix
          </h3>
          <div className="mt-4 space-y-3">
            <Bar label="Patients" value={s.patientsCount} total={s.usersCount} color="bg-blue-500" />
            <Bar
              label="Caregivers"
              value={s.caregiversCount}
              total={s.usersCount}
              color="bg-emerald-500"
            />
            <Bar
              label="Charities"
              value={s.charitiesCount}
              total={s.usersCount}
              color="bg-rose-500"
            />
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Recent cases
            </h3>
            <Link
              href="/admin/cases"
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {s.recentCases.length === 0 ? (
            <div className="mt-4 text-sm text-slate-500 py-8 text-center">
              No cases yet.
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {s.recentCases.map((c: any) => (
                <li
                  key={c.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {c.title || "(untitled case)"}
                    </div>
                    <div className="text-xs text-slate-500">
                      {c.case_number || c.id.slice(0, 8)} ·{" "}
                      {new Date(c.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <UrgencyBadge level={c.urgency_level} />
                    <StatusBadge status={c.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ------- bits ------- */

function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl bg-white border border-slate-200 p-5 ${className}`}
    >
      {children}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
  sub,
  href,
}: {
  label: string;
  value: number;
  icon: any;
  accent: "blue" | "emerald" | "cyan" | "rose";
  sub?: string;
  href?: string;
}) {
  const map = {
    blue: "bg-blue-50 text-blue-700",
    emerald: "bg-emerald-50 text-emerald-700",
    cyan: "bg-cyan-50 text-cyan-700",
    rose: "bg-rose-50 text-rose-700",
  } as const;

  const inner = (
    <div className="rounded-xl bg-white border border-slate-200 p-5 hover:border-slate-300 transition-colors">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center ${map[accent]}`}
        >
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="mt-3 text-3xl font-bold text-slate-900 tracking-tight">
        {value.toLocaleString()}
      </div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );

  return href ? <Link href={href}>{inner}</Link> : inner;
}

function Bar({
  label,
  value,
  total,
  color,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>{label}</span>
        <span className="font-mono">
          {value} ({pct}%)
        </span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full ${color}`}
          style={{ width: `${Math.max(pct, 2)}%` }}
        />
      </div>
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

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return null;
  const map: Record<string, string> = {
    pending: "bg-blue-100 text-blue-700",
    active: "bg-emerald-100 text-emerald-700",
    completed: "bg-slate-100 text-slate-600",
    cancelled: "bg-red-100 text-red-700",
  };
  return (
    <span
      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
        map[status] || map.pending
      }`}
    >
      {status}
    </span>
  );
}
