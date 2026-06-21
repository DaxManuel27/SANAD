"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/libs/supabase/client";
import { Menu, X, ChevronRight, ShieldCheck, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [locale, setLocale] = useState("en");

  useEffect(() => {
    const current = document.cookie
      .split("; ")
      .find((row) => row.startsWith("locale="))
      ?.split("=")[1];
    setLocale(current === "ar" ? "ar" : "en");
  }, []);

  const toggle = (next: string) => {
    document.cookie = `locale=${next}; path=/; max-age=${60 * 60 * 24 * 365}`;
    document.documentElement.lang = next;
    document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
    setLocale(next);
    router.refresh();
  };

  if (compact) {
    return (
      <button
        onClick={() => toggle(locale === "en" ? "ar" : "en")}
        className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
        aria-label="Switch language"
      >
        <Globe className="w-4 h-4" />
        <span>{locale === "en" ? "العربية" : "English"}</span>
      </button>
    );
  }

  return (
    <div className="flex gap-2">
      <button
        onClick={() => toggle("en")}
        className={cn(
          "px-3 py-2 rounded-lg text-sm font-medium transition-colors",
          locale === "en"
            ? "bg-blue-50 text-blue-700"
            : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
        )}
      >
        🇬🇧 English
      </button>
      <button
        onClick={() => toggle("ar")}
        className={cn(
          "px-3 py-2 rounded-lg text-sm font-medium transition-colors",
          locale === "ar"
            ? "bg-blue-50 text-blue-700"
            : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
        )}
      >
        🇦🇪 العربية
      </button>
    </div>
  );
}

const NAV_LINK_KEYS = [
  { href: "/plans", key: "plans" },
] as const;

// Roles with a dedicated portal — the header CTA links straight here instead
// of the generic /dashboard (which only renders the patient/caregiver/charity
// shell and is empty for these roles).
const PORTAL_BY_ROLE: Record<string, string> = {
  admin: "/admin",
  case_manager: "/case-manager",
  nurse: "/nurse",
  insurance_company: "/insurance-portal",
  agent: "/agent",
};

export default function SiteHeader() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [role, setRole] = useState<string | null>(null);
  const tNav = useTranslations("nav");

  // Resolve the user's portal from their role (falls back to /dashboard).
  const portalHref = (role && PORTAL_BY_ROLE[role]) || "/dashboard";

  useEffect(() => {
    const supabase = createClient();

    const loadRole = async (uid: string | undefined) => {
      if (!uid) {
        setRole(null);
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", uid)
        .single();
      setRole(profile?.role ?? null);
    };

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      loadRole(data.user?.id);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      loadRole(session?.user?.id);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setIsOpen(false), [pathname]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full transition-all duration-200",
        scrolled
          ? "bg-white/85 backdrop-blur-md border-b border-slate-200 shadow-sm"
          : "bg-white/0 border-b border-transparent"
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" strokeWidth={2.5} />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-lg font-bold text-slate-900 tracking-tight">SANAD</span>
              <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider -mt-0.5">
                Patient Advise System
              </span>
            </div>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_LINK_KEYS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    active
                      ? "text-blue-700 bg-blue-50"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  )}
                >
                  {tNav(link.key)}
                </Link>
              );
            })}
          </nav>

          {/* Language switcher (desktop) */}
          <div className="hidden lg:flex items-center">
            <LanguageSwitcher compact />
          </div>

          {/* Desktop CTAs */}
          <div className="hidden lg:flex items-center gap-2">
            {user ? (
              <Link
                href={portalHref}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors"
              >
                {tNav("openDashboard")}
                <ChevronRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors"
                >
                  {tNav("signIn")}
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors"
                >
                  {tNav("signUp")}
                </Link>
              </>
            )}
          </div>

          {/* Mobile burger */}
          <button
            type="button"
            className="lg:hidden p-2 -mr-2 rounded-lg text-slate-700 hover:bg-slate-100"
            onClick={() => setIsOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {isOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col gap-1">
            {/* Language switcher (mobile) */}
            <div className="mb-1 pb-2 border-b border-slate-100">
              <LanguageSwitcher />
            </div>
            {NAV_LINK_KEYS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  pathname === link.href
                    ? "text-blue-700 bg-blue-50"
                    : "text-slate-700 hover:bg-slate-100"
                )}
              >
                {tNav(link.key)}
              </Link>
            ))}
            <div className="h-px bg-slate-200 my-2" />
            {user ? (
              <Link
                href={portalHref}
                className="px-3 py-2.5 rounded-lg text-sm font-semibold bg-blue-700 text-white text-center"
              >
                {tNav("openDashboard")}
              </Link>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  href="/login"
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 border border-slate-200 text-center hover:bg-slate-50"
                >
                  {tNav("signIn")}
                </Link>
                <Link
                  href="/register"
                  className="px-3 py-2.5 rounded-lg text-sm font-semibold bg-blue-700 text-white text-center"
                >
                  {tNav("signUp")}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
