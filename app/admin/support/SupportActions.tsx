"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Loader2, PlayCircle, CheckCircle2, RotateCcw } from "lucide-react";

type Status = "open" | "in_progress" | "closed";

export default function SupportActions({
  ticketId,
  status,
}: {
  ticketId: string;
  status: Status;
}) {
  const router = useRouter();
  const [working, setWorking] = useState<Status | null>(null);

  const setStatus = async (next: Status) => {
    setWorking(next);
    try {
      const res = await fetch("/api/admin/support-ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId, status: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      toast.success(
        next === "in_progress"
          ? "Marked in progress"
          : next === "closed"
          ? "Ticket closed"
          : "Ticket reopened"
      );
      router.refresh();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setWorking(null);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row gap-2 pt-1">
      {status === "open" && (
        <button
          type="button"
          disabled={!!working}
          onClick={() => setStatus("in_progress")}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          {working === "in_progress" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <PlayCircle className="w-3.5 h-3.5" />
          )}
          Start
        </button>
      )}
      {status !== "closed" && (
        <button
          type="button"
          disabled={!!working}
          onClick={() => setStatus("closed")}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
        >
          {working === "closed" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5" />
          )}
          Close
        </button>
      )}
      {status === "closed" && (
        <button
          type="button"
          disabled={!!working}
          onClick={() => setStatus("open")}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold hover:bg-slate-200 disabled:opacity-50"
        >
          {working === "open" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RotateCcw className="w-3.5 h-3.5" />
          )}
          Reopen
        </button>
      )}
    </div>
  );
}
