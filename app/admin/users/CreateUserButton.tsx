"use client";

import { useRouter } from "next/navigation";
import React, { useState } from "react";
import {
  X,
  UserPlus,
  Stethoscope,
  HeartHandshake,
  ShieldCheck,
} from "lucide-react";

type Role = "caregiver" | "charity" | "admin";

const ROLE_OPTIONS: {
  id: Role;
  label: string;
  description: string;
  icon: any;
}[] = [
  {
    id: "caregiver",
    label: "Caregiver / Doctor",
    description: "Manages patient cases, sends messages, books follow-ups.",
    icon: Stethoscope,
  },
  {
    id: "charity",
    label: "Charity",
    description: "Reviews eligible cases and approves sponsorships.",
    icon: HeartHandshake,
  },
  {
    id: "admin",
    label: "Administrator",
    description: "Full back-office access (use sparingly).",
    icon: ShieldCheck,
  },
];

function genPassword() {
  const chars =
    "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*";
  let out = "";
  for (let i = 0; i < 14; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function CreateUserButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<Role>("caregiver");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{
    email: string;
    password: string;
    role: Role;
  } | null>(null);

  const reset = () => {
    setRole("caregiver");
    setFullName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setError("");
    setCreated(null);
    setSubmitting(false);
  };

  const close = () => {
    setOpen(false);
    setTimeout(reset, 200);
    if (created) router.refresh();
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!fullName.trim() || !email.trim() || !password) {
      setError("Full name, email, and password are required.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/create-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          fullName,
          phone,
          role,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.error || "Failed to create user.");
        return;
      }
      setCreated({ email, password, role });
    } catch (err: any) {
      setError(err?.message || "Unexpected error.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800"
      >
        <UserPlus className="w-4 h-4" />
        Create user
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {created ? "Account created" : "Create caregiver / charity account"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {created
                    ? "Share these credentials with the user. They can sign in at /login."
                    : "Account is auto-verified and ready to sign in immediately."}
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {created ? (
              <div className="p-6 space-y-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="text-sm font-semibold text-emerald-900">
                    {created.role === "caregiver"
                      ? "Caregiver account created"
                      : created.role === "charity"
                        ? "Charity account created"
                        : "Admin account created"}
                  </div>
                  <div className="text-xs text-emerald-800 mt-0.5">
                    They can sign in at <code>/login</code> with the credentials below.
                  </div>
                </div>

                <Cred label="Email" value={created.email} />
                <Cred label="Temporary password" value={created.password} mono />

                <p className="text-xs text-slate-500">
                  Recommend they change the password on first login (Settings → Security).
                </p>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      reset();
                    }}
                    className="flex-1 h-10 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Create another
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    className="flex-1 h-10 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="p-6 space-y-5">
                {error && (
                  <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-sm">
                    {error}
                  </div>
                )}

                <div>
                  <div className="block text-sm font-medium text-slate-700 mb-2">
                    Account type
                  </div>
                  <div className="grid gap-2">
                    {ROLE_OPTIONS.map((r) => {
                      const selected = role === r.id;
                      const Icon = r.icon;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setRole(r.id)}
                          className={
                            "text-left flex items-start gap-3 p-3 rounded-xl border transition-colors " +
                            (selected
                              ? "border-blue-500 bg-blue-50/40 ring-1 ring-blue-500"
                              : "border-slate-200 bg-white hover:bg-slate-50")
                          }
                        >
                          <div
                            className={
                              "w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 " +
                              (selected
                                ? "bg-blue-700 text-white"
                                : "bg-slate-100 text-slate-600")
                            }
                          >
                            <Icon className="w-4.5 h-4.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold text-slate-900">
                              {r.label}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {r.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Field
                  label={role === "charity" ? "Organization name" : "Full name"}
                  value={fullName}
                  onChange={setFullName}
                  placeholder={
                    role === "charity"
                      ? "Emirates Care Foundation"
                      : "Dr. Aya Hassan"
                  }
                  disabled={submitting}
                  required
                />
                <Field
                  label="Email address"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  placeholder="user@example.com"
                  disabled={submitting}
                  required
                />
                <Field
                  label="Phone (optional)"
                  type="tel"
                  value={phone}
                  onChange={setPhone}
                  placeholder="+971 50 123 4567"
                  disabled={submitting}
                />

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-sm font-medium text-slate-700">
                      Temporary password
                    </label>
                    <button
                      type="button"
                      onClick={() => setPassword(genPassword())}
                      className="text-xs font-semibold text-blue-700 hover:text-blue-800"
                    >
                      Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    disabled={submitting}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={close}
                    className="flex-1 h-10 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    disabled={submitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 h-10 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-60"
                  >
                    {submitting ? "Creating…" : "Create account"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  disabled,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
      />
    </div>
  );
}

function Cred({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  const copy = () => {
    navigator.clipboard?.writeText(value).catch(() => {});
  };
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
          {label}
        </div>
        <div
          className={
            "text-sm text-slate-900 truncate " + (mono ? "font-mono" : "")
          }
        >
          {value}
        </div>
      </div>
      <button
        type="button"
        onClick={copy}
        className="text-xs font-semibold text-blue-700 hover:text-blue-800"
      >
        Copy
      </button>
    </div>
  );
}
