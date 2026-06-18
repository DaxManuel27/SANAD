"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Loader2, PhoneCall } from "lucide-react";

const EMPTY = {
  fullName: "",
  email: "",
  phone: "",
  title: "",
  condition: "",
  description: "",
  urgency: "medium",
};

export default function LogCallForm() {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const set = (k: keyof typeof EMPTY, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/agent/create-case", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      toast.success("Call logged — case created");
      setForm(EMPTY);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const input =
    "w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";

  return (
    <form
      onSubmit={submit}
      className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
    >
      <h2 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
        <PhoneCall className="w-4 h-4 text-blue-600" />
        Log a new call
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-slate-500">Caller name *</label>
          <input
            className={input}
            value={form.fullName}
            onChange={(e) => set("fullName", e.target.value)}
            required
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-500">Email *</label>
          <input
            type="email"
            className={input}
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            required
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-500">Phone</label>
          <input
            className={input}
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="+9715xxxxxxx"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-500">Urgency</label>
          <select
            className={input}
            value={form.urgency}
            onChange={(e) => set("urgency", e.target.value)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="emergency">Emergency</option>
          </select>
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-slate-500">Case title *</label>
        <input
          className={input}
          value={form.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder="Short summary of the call"
          required
        />
      </div>

      <div>
        <label className="text-xs font-medium text-slate-500">Medical condition</label>
        <input
          className={input}
          value={form.condition}
          onChange={(e) => set("condition", e.target.value)}
        />
      </div>

      <div>
        <label className="text-xs font-medium text-slate-500">Notes from the call</label>
        <textarea
          className={`${input} h-24 py-2`}
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <PhoneCall className="w-4 h-4" />}
        Create case
      </button>
    </form>
  );
}
