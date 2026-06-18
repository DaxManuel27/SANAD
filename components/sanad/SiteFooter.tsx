import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ShieldCheck, Mail, Phone, MapPin } from "lucide-react";

export default async function SiteFooter() {
  const t = await getTranslations("footer");

  const sections = [
    {
      title: t("platform"),
      links: [{ href: "/plans", label: t("plansPricing") }],
    },
    {
      title: t("for"),
      links: [
        { href: "/register?role=patient", label: t("patients") },
        { href: "/register?role=caregiver", label: t("caregivers") },
        { href: "/register?role=charity", label: t("charities") },
        { href: "/insurance", label: t("insurancePartners") },
      ],
    },
    {
      title: t("legal"),
      links: [
        { href: "/privacy", label: t("privacyPolicy") },
        { href: "/terms", label: t("termsOfService") },
      ],
    },
  ];

  return (
    <footer className="bg-slate-50 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-8">
          {/* Brand block */}
          <div className="col-span-2 md:col-span-2">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center shadow-sm">
                <ShieldCheck className="w-5 h-5 text-white" strokeWidth={2.5} />
              </div>
              <div className="leading-tight">
                <div className="text-base font-bold text-slate-900">SANAD</div>
                <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">
                  {t("subtitle")}
                </div>
              </div>
            </Link>
            <p className="mt-4 text-sm text-slate-600 leading-relaxed max-w-xs">
              {t("tagline")}
            </p>

            <div className="mt-5 space-y-2 text-sm text-slate-600">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-slate-400" />
                <a href="mailto:support@sanad.health" className="hover:text-slate-900">
                  support@sanad.health
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-slate-400" />
                <span dir="ltr">+971 4 000 0000</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-400" />
                <span>Dubai, United Arab Emirates</span>
              </div>
            </div>
          </div>

          {/* Link columns */}
          {sections.map((section) => (
            <div key={section.title}>
              <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mb-4">
                {section.title}
              </h4>
              <ul className="space-y-2.5">
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-slate-600 hover:text-blue-700 transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 pt-6 border-t border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            {t("rights", { year: new Date().getFullYear() })}
          </p>
          <p className="text-xs text-slate-500">
            {t("emergency")}{" "}
            <span className="font-semibold text-slate-700">999</span>{" "}
            {t("emergencyImmediately")}
          </p>
        </div>
      </div>
    </footer>
  );
}
