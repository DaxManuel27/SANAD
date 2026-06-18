"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Loader2, FilePlus2, X } from "lucide-react";

export default function IntakeActions({
  intakeId,
  fromEmail,
}: {
  intakeId: string;
  fromEmail: string;
}) {
  const router = useRouter();
  const [patientEmail, setPatientEmail] = useState(fromEmail);
  const [working, setWorking] = useState<"convert" | "dismiss" | null>(null);

  const act = async (action: "convert" | "dismiss") => {
    setWorking(action);
    try {
      const res = await fetch("/api/admin/email-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intakeId, action, patientEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      toast.success(action === "convert" ? "Case created" : "Intake dismissed");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setWorking(null);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row gap-2 pt-1">
      <input
        type="email"
        value={patientEmail}
        onChange={(e) => setPatientEmail(e.target.value)}
        placeholder="Patient account email…"
        className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm"
      />
      <button
        type="button"
        disabled={!!working || !patientEmail}
        onClick={() => act("convert")}
        className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
      >
        {working === "convert" ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <FilePlus2 className="w-3.5 h-3.5" />
        )}
        Convert to case
      </button>
      <button
        type="button"
        disabled={!!working}
        onClick={() => act("dismiss")}
        className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold hover:bg-slate-200 disabled:opacity-50"
      >
        {working === "dismiss" ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <X className="w-3.5 h-3.5" />
        )}
        Dismiss
      </button>
    </div>
  );
}
