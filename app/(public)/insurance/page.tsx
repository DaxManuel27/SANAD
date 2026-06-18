import Link from "next/link";
import {
  Building2,
  ShieldCheck,
  TrendingUp,
  FileSpreadsheet,
  ArrowRight,
  Mail,
  CalendarClock,
} from "lucide-react";

export const metadata = {
  title: "For Insurance Partners — SANAD",
  description:
    "SANAD is preparing a dedicated portal for insurance companies — claims integration, real-time case data, and risk analytics. Join the early access list.",
};

export default function InsurancePage() {
  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-blue-50/60 via-white to-white" />
        <div className="absolute inset-x-0 top-0 -z-10 h-[400px] bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.15),transparent_60%)]" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12 lg:pt-24 lg:pb-16">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
              <CalendarClock className="w-3.5 h-3.5" />
              Phase 2 — Coming soon
            </div>
            <h1 className="mt-5 text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
              An insurance partner portal,{" "}
              <span className="bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                purpose-built for SANAD
              </span>
            </h1>
            <p className="mt-5 text-lg text-slate-600 leading-relaxed max-w-2xl">
              We&apos;re designing a dedicated workspace for insurance companies
              to integrate with SANAD — verify policies, exchange medical
              documentation securely, and access real-time analytics on the
              cases you cover.
            </p>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="pb-20 lg:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-5">
            <Capability
              icon={ShieldCheck}
              title="Policy verification"
              desc="Real-time eligibility checks tied to each patient case, eliminating fax loops and manual lookups."
            />
            <Capability
              icon={FileSpreadsheet}
              title="Claims & document exchange"
              desc="Receive structured medical reports, prescriptions, and case summaries directly from SANAD providers."
            />
            <Capability
              icon={TrendingUp}
              title="Risk & cohort analytics"
              desc="See aggregate trends across the cases your members generate — by specialty, urgency, region, and outcome."
            />
          </div>
        </div>
      </section>

      {/* Early access */}
      <section className="pb-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 to-slate-800 text-white p-10 sm:p-14">
            <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full bg-blue-500/20 blur-3xl" />
            <div className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full bg-cyan-500/20 blur-3xl" />

            <div className="relative grid md:grid-cols-2 gap-8 items-center">
              <div>
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/10 mb-5">
                  <Building2 className="w-6 h-6 text-white" />
                </div>
                <h2 className="text-3xl font-bold tracking-tight">
                  Become a launch partner
                </h2>
                <p className="mt-3 text-slate-300 leading-relaxed">
                  We&apos;re onboarding a small group of insurers ahead of public
                  release. Get early API access, shape the roadmap, and lock in
                  preferred integration terms.
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <Link
                  href="/insurance-register"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white text-slate-900 font-semibold hover:bg-slate-100 transition-all"
                >
                  Request early access
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="mailto:partnerships@sanad.health?subject=Insurance%20partner%20portal"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold transition-all border border-white/20"
                >
                  <Mail className="w-4 h-4" />
                  partnerships@sanad.health
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Capability({
  icon: Icon,
  title,
  desc,
}: {
  icon: any;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-6 hover:shadow-md hover:border-slate-300 transition-all">
      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-100 flex items-center justify-center text-blue-700 mb-4">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{desc}</p>
    </div>
  );
}
