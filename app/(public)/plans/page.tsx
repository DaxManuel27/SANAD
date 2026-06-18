import { getTranslations } from "next-intl/server";
import { CheckCircle, Shield, Clock, Heart, Mail } from "lucide-react";

const FEATURE_KEYS = ["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8"] as const;

export default async function PlansPage() {
  const t = await getTranslations("plans");

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-cyan-50 py-16 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-blue-100 text-blue-700 text-sm font-semibold px-4 py-2 rounded-full mb-4">
            {t("badge")}
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">{t("title")}</h1>
          <p className="text-lg text-gray-600 max-w-xl mx-auto">{t("sub")}</p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-blue-100 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-cyan-600 p-10 text-white text-center">
            <p className="text-blue-200 font-medium mb-2">{t("annualMembership")}</p>
            <div className="flex items-baseline justify-center gap-2">
              <span className="text-6xl font-black">100</span>
              <span className="text-2xl font-semibold">AED</span>
            </div>
            <p className="text-blue-200 mt-1">{t("perYear")}</p>
          </div>

          <div className="p-10">
            <ul className="space-y-4 mb-10">
              {FEATURE_KEYS.map((k) => (
                <li key={k} className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 shrink-0" />
                  <span className="text-gray-700">{t(`features.${k}`)}</span>
                </li>
              ))}
            </ul>

            <a
              href="mailto:support@sanad.health?subject=SANAD Annual Membership"
              className="w-full py-4 px-8 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-lg flex items-center justify-center gap-2 transition"
            >
              <Mail className="w-5 h-5" />
              {t("contactToSubscribe")}
            </a>
            <p className="text-center text-sm text-gray-500 mt-3">{t("responseTime")}</p>
          </div>

          <div className="border-t border-gray-100 px-10 py-6 grid grid-cols-3 gap-4 text-center bg-gray-50">
            <div className="flex flex-col items-center gap-1 text-sm text-gray-600">
              <Shield className="w-5 h-5 text-blue-500" />
              {t("securePrivate")}
            </div>
            <div className="flex flex-col items-center gap-1 text-sm text-gray-600">
              <Clock className="w-5 h-5 text-blue-500" />
              {t("response24")}
            </div>
            <div className="flex flex-col items-center gap-1 text-sm text-gray-600">
              <Heart className="w-5 h-5 text-blue-500" />
              {t("uaeTeam")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
