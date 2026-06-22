"use client";

import Link from "next/link";
import React, { useState } from "react";
import { createClient } from "@/libs/supabase/client";
import { useTranslations } from "next-intl";
import {
  User,
  Mail,
  Lock,
  Phone,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  MailCheck,
} from "lucide-react";

export default function RegisterPage() {
  const t = useTranslations("auth");

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [resendState, setResendState] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");

  const set = (k: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [k]: value }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: "" }));
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!formData.name.trim()) e.name = t("register.errors.name");
    if (!formData.email.trim()) e.email = t("register.errors.email");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email))
      e.email = t("register.errors.emailInvalid");
    if (!formData.password) e.password = t("register.errors.password");
    else if (formData.password.length < 6)
      e.password = t("register.errors.passwordShort");
    if (!formData.phone.trim()) e.phone = t("register.errors.phone");
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    setIsLoading(true);
    setErrors({});

    try {
      const supabase = createClient();

      // Send the confirmation email link to the deployed site (or the current
      // origin as a fallback), not Supabase's default Site URL — otherwise the
      // link points at localhost. Must also be allow-listed in Supabase →
      // Authentication → URL Configuration → Redirect URLs.
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;

      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: `${siteUrl}/api/auth/callback`,
          data: {
            full_name: formData.name,
            phone: formData.phone,
            role: "patient",
          },
        },
      });

      if (error) {
        setErrors({ form: error.message });
        return;
      }

      if (data.user) {
        const { error: profileError } = await supabase
          .from("profiles")
          .upsert({
            id: data.user.id,
            full_name: formData.name,
            phone: formData.phone,
            role: "patient",
            profile_complete: 30,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        if (profileError) console.error("Profile creation error:", profileError);

        setSuccess(t("register.successMessage"));
      }
    } catch (err) {
      console.error(err);
      setErrors({ form: t("register.genericError") });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setResendState("sending");
    try {
      const supabase = createClient();
      const siteUrl =
        process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: formData.email,
        options: { emailRedirectTo: `${siteUrl}/api/auth/callback` },
      });
      if (error) {
        setResendState("error");
        return;
      }
      setResendState("sent");
    } catch (err) {
      console.error(err);
      setResendState("error");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50/40 via-white to-white flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-6"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          {t("backToHome")}
        </Link>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-8 pt-8 pb-6 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-700 mb-4">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {t("register.title")}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              {t("register.subtitle")}
            </p>
          </div>

          {success ? (
            <div className="px-8 pb-8 text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-emerald-100 mb-4">
                <MailCheck className="h-8 w-8 text-emerald-600" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-1">
                {t("register.successTitle")}
              </h3>
              <p className="text-sm text-slate-600">{success}</p>

              <div className="mt-4 rounded-lg bg-blue-50 border border-blue-100 px-4 py-3 text-sm text-blue-900">
                {t("register.successEmailSentTo", { email: formData.email })}
              </div>
              <p className="text-xs text-slate-400 mt-3">
                {t("register.successCheckSpam")}
              </p>

              <Link
                href="/login"
                className="mt-6 w-full inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-blue-700 text-white font-semibold text-sm hover:bg-blue-800"
              >
                {t("register.goToSignIn")}
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </Link>

              {resendState === "sent" ? (
                <p className="mt-4 text-sm font-medium text-emerald-600">
                  {t("register.resent")}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendState === "sending"}
                  className="mt-4 text-sm font-medium text-blue-700 hover:text-blue-800 disabled:opacity-60"
                >
                  {resendState === "sending"
                    ? t("register.resending")
                    : t("register.resend")}
                </button>
              )}
              {resendState === "error" && (
                <p className="mt-2 text-xs text-red-600">
                  {t("register.resendError")}
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="px-8 pb-8 space-y-5">
              {errors.form && (
                <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
                  {errors.form}
                </div>
              )}

              <Field
                id="name"
                label={t("register.nameLabel")}
                icon={User}
                placeholder={t("register.namePlaceholder")}
                value={formData.name}
                onChange={(v) => set("name", v)}
                error={errors.name}
                disabled={isLoading}
              />

              <Field
                id="email"
                type="email"
                label={t("emailLabel")}
                icon={Mail}
                placeholder={t("emailPlaceholder")}
                value={formData.email}
                onChange={(v) => set("email", v)}
                error={errors.email}
                disabled={isLoading}
              />

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {t("passwordLabel")}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(e) => set("password", e.target.value)}
                    placeholder={t("register.passwordPlaceholder")}
                    disabled={isLoading}
                    className={`w-full h-11 pl-10 pr-10 rounded-lg border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 ${
                      errors.password
                        ? "border-red-300 text-red-900"
                        : "border-slate-300 text-slate-900"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 rtl:right-auto rtl:left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={t("togglePassword")}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{errors.password}</p>
                )}
              </div>

              <Field
                id="phone"
                type="tel"
                label={t("register.phoneLabel")}
                icon={Phone}
                placeholder={t("register.phonePlaceholder")}
                value={formData.phone}
                onChange={(v) => set("phone", v)}
                error={errors.phone}
                disabled={isLoading}
              />

              <button
                type="submit"
                disabled={isLoading}
                className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-blue-700 text-white font-semibold text-sm hover:bg-blue-800 disabled:opacity-60"
              >
                {isLoading ? t("register.submitting") : t("register.submit")}
                {!isLoading && <ArrowRight className="w-4 h-4 rtl:rotate-180" />}
              </button>

              <p className="text-center text-sm text-slate-600">
                {t("register.haveAccount")}{" "}
                <Link
                  href="/login"
                  className="font-semibold text-blue-700 hover:text-blue-800"
                >
                  {t("register.signIn")}
                </Link>
              </p>

              <p className="text-center text-xs text-slate-500 pt-2">
                {t("register.staffNote")}
              </p>
            </form>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          {t("register.agree")}{" "}
          <Link href="/terms" className="underline hover:text-slate-700">
            {t("terms")}
          </Link>{" "}
          {t("and")}{" "}
          <Link href="/privacy" className="underline hover:text-slate-700">
            {t("privacy")}
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  icon: Icon,
  placeholder,
  value,
  onChange,
  error,
  disabled,
  type = "text",
}: {
  id: string;
  label: string;
  icon: any;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  type?: string;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-slate-700 mb-1.5"
      >
        {label}
      </label>
      <div className="relative">
        <Icon className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className={`w-full h-11 pl-10 pr-3 rtl:pl-3 rtl:pr-10 rounded-lg border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 ${
            error ? "border-red-300 text-red-900" : "border-slate-300 text-slate-900"
          }`}
        />
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
