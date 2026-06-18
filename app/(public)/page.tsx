import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  ArrowRight,
  ShieldCheck,
  HeartHandshake,
  Stethoscope,
  ClipboardList,
  Activity,
  CheckCircle2,
  Phone,
  MessageSquare,
  CalendarCheck,
  FileCheck2,
} from "lucide-react";

export const metadata = {
  title: "SANAD — Patient Advise System",
  description:
    "SANAD helps patients submit their medical case, get matched with the right doctor, and access charitable support when they need it.",
};

export default async function HomePage() {
  const t = await getTranslations("landing");

  return (
    <>
      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-blue-50/60 via-white to-white" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 leading-[1.05]">
                {t("heroTitle1")}{" "}
                <span className="text-blue-700">{t("heroTitleHighlight")}</span>.
              </h1>

              <p className="mt-5 text-lg text-slate-600 leading-relaxed max-w-2xl">
                {t("heroSub")}
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-700 text-white font-semibold shadow-sm hover:bg-blue-800 transition-colors"
                >
                  {t("submitCase")}
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-200 text-slate-800 font-semibold hover:bg-slate-50 transition-colors"
                >
                  {t("seeHow")}
                </a>
              </div>

              <p className="mt-6 text-sm text-slate-500">
                {t("haveAccount")}{" "}
                <Link
                  href="/login"
                  className="font-semibold text-blue-700 hover:text-blue-800"
                >
                  {t("signIn")}
                </Link>
              </p>
            </div>

            {/* Hero card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-700 flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4 text-white" />
                    </div>
                    <div className="text-sm">
                      <div className="font-semibold text-slate-900">
                        {t("heroCard.caseNo")}
                      </div>
                      <div className="text-xs text-slate-500">
                        {t("heroCard.submittedNow")}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-full">
                    {t("heroCard.active")}
                  </span>
                </div>

                <div className="p-6 space-y-4">
                  <Step
                    icon={ClipboardList}
                    title={t("heroCard.step1Title")}
                    sub={t("heroCard.step1Sub")}
                    done
                  />
                  <Step
                    icon={Stethoscope}
                    title={t("heroCard.step2Title")}
                    sub={t("heroCard.step2Sub")}
                    done
                  />
                  <Step
                    icon={CalendarCheck}
                    title={t("heroCard.step3Title")}
                    sub={t("heroCard.step3Sub")}
                    active
                  />
                  <Step
                    icon={HeartHandshake}
                    title={t("heroCard.step4Title")}
                    sub={t("heroCard.step4Sub")}
                  />
                </div>

                <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                  <div className="text-xs text-slate-500">
                    {t("heroCard.nextStep")}
                  </div>
                  <span className="text-xs font-semibold text-blue-700">
                    {t("heroCard.viewCase")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ HOW IT WORKS ============ */}
      <section id="how-it-works" className="py-20 lg:py-24 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
              {t("howTitle")}
            </h2>
            <p className="mt-4 text-lg text-slate-600">{t("howSub")}</p>
          </div>

          <div className="mt-14 grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            <StepCard n="01" icon={ClipboardList} title={t("how1Title")} desc={t("how1Desc")} />
            <StepCard n="02" icon={Stethoscope} title={t("how2Title")} desc={t("how2Desc")} />
            <StepCard n="03" icon={MessageSquare} title={t("how3Title")} desc={t("how3Desc")} />
            <StepCard n="04" icon={FileCheck2} title={t("how4Title")} desc={t("how4Desc")} />
          </div>

        </div>
      </section>

      {/* ============ SERVICES ============ */}
      <section className="py-20 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
                {t("servicesTitle")}
              </h2>
              <p className="mt-4 text-lg text-slate-600">{t("servicesSub")}</p>
            </div>

            <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
              <ServiceTile icon={Stethoscope} title={t("svc1Title")} desc={t("svc1Desc")} />
              <ServiceTile icon={Activity} title={t("svc2Title")} desc={t("svc2Desc")} />
              <ServiceTile icon={MessageSquare} title={t("svc3Title")} desc={t("svc3Desc")} />
              <ServiceTile icon={CalendarCheck} title={t("svc4Title")} desc={t("svc4Desc")} />
              <ServiceTile icon={FileCheck2} title={t("svc5Title")} desc={t("svc5Desc")} />
              <ServiceTile icon={HeartHandshake} title={t("svc6Title")} desc={t("svc6Desc")} />
            </div>
          </div>
        </div>
      </section>

      {/* ============ FINAL CTA ============ */}
      <section className="py-20 lg:py-24 bg-slate-50 border-t border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-10 sm:p-14">
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
                  {t("ctaTitle")}
                </h3>
                <p className="mt-3 text-lg text-slate-600">{t("ctaSub")}</p>
                <div className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {t("ctaNoCard")}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row md:flex-col gap-3">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-700 text-white font-semibold hover:bg-blue-800 transition-colors"
                >
                  {t("createAccount")}
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                </Link>
                <a
                  href="mailto:support@sanad.health"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-200 text-slate-800 font-semibold hover:bg-slate-50 transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  {t("talkToTeam")}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/* ============ small components ============ */

function Step({
  icon: Icon,
  title,
  sub,
  done,
  active,
}: {
  icon: any;
  title: string;
  sub: string;
  done?: boolean;
  active?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <div
        className={
          "mt-0.5 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 " +
          (done
            ? "bg-emerald-100 text-emerald-700"
            : active
              ? "bg-blue-100 text-blue-700 ring-2 ring-blue-200"
              : "bg-slate-100 text-slate-400")
        }
      >
        {done ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
      </div>
      <div className="flex-1 min-w-0">
        <div
          className={
            "text-sm font-semibold " +
            (done || active ? "text-slate-900" : "text-slate-500")
          }
        >
          {title}
        </div>
        <div className="text-xs text-slate-500 mt-0.5">{sub}</div>
      </div>
    </div>
  );
}

function StepCard({
  n,
  icon: Icon,
  title,
  desc,
}: {
  n: string;
  icon: any;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-6">
      <div className="flex items-center justify-between">
        <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
          <Icon className="w-5 h-5" />
        </div>
        <span className="text-xs font-bold text-slate-300 tracking-wider">
          {n}
        </span>
      </div>
      <h4 className="mt-4 text-base font-semibold text-slate-900">{title}</h4>
      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{desc}</p>
    </div>
  );
}

function ServiceTile({
  icon: Icon,
  title,
  desc,
}: {
  icon: any;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-100">
          <Icon className="w-4 h-4" />
        </div>
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
      </div>
      <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{desc}</p>
    </div>
  );
}
