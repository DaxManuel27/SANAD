import { ReactNode } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/libs/supabase/server";
import ButtonAccount from "@/components/ButtonAccount";
import {
  ShieldCheck,
  LayoutDashboard,
  Users as UsersIcon,
  ClipboardList,
  Stethoscope,
  HeartHandshake,
  AlertTriangle,
  UserCheck,
  UserCog,
  Phone,
  Building2,
  FileText,
  BarChart3,
  Inbox,
  LifeBuoy,
} from "lucide-react";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Users", icon: UsersIcon },
  { href: "/admin/patients", label: "Patients", icon: UserCheck },
  { href: "/admin/cases", label: "Cases", icon: ClipboardList },
  { href: "/admin/intake", label: "Email Intake", icon: Inbox },
  { href: "/admin/support", label: "Support Tickets", icon: LifeBuoy },
  { href: "/admin/providers", label: "Providers", icon: Stethoscope },
  { href: "/admin/charity", label: "Charity matches", icon: HeartHandshake },
  { href: "/admin/insurance", label: "Insurance Partners", icon: Building2 },
  { href: "/admin/contracts", label: "Contracts", icon: FileText },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/case-manager", label: "Case Manager Portal", icon: UserCog },
  { href: "/nurse", label: "Nurse Portal", icon: Phone },
];

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?redirect=/admin");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();

  const isAdmin = profile?.role === "admin";

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/admin" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-900 to-slate-700 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
              <div className="leading-tight">
                <div className="text-base font-bold text-slate-900">
                  SANAD Admin
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
                  Operations console
                </div>
              </div>
            </Link>
            <ButtonAccount />
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!isAdmin ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-8 text-center">
            <div className="mx-auto inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-100 mb-3">
              <AlertTriangle className="w-6 h-6 text-amber-600" />
            </div>
            <h2 className="text-lg font-bold text-amber-900">
              Admin access required
            </h2>
            <p className="mt-1 text-sm text-amber-800 max-w-md mx-auto">
              Your account ({profile?.full_name || user.email}) does not have
              the <code className="font-mono">admin</code> role. Contact a
              SANAD administrator to be granted access.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/dashboard"
                className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-sm font-medium hover:bg-slate-50"
              >
                Go to my dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Sidebar */}
            <aside className="lg:col-span-3">
              <nav className="bg-white rounded-xl border border-slate-200 p-2 sticky top-24">
                {NAV.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                  >
                    <item.icon className="w-4 h-4 text-slate-400" />
                    {item.label}
                  </Link>
                ))}
              </nav>
            </aside>

            <main className="lg:col-span-9 min-w-0">{children}</main>
          </div>
        )}
      </div>
    </div>
  );
}
