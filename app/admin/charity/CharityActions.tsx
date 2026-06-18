"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/libs/supabase/client";
import toast from "react-hot-toast";
import { Check, XCircle } from "lucide-react";

export default function CharityActions({
  caseId,
  charities,
  patientId,
}: {
  caseId: string;
  charities: { id: string; full_name: string | null }[];
  patientId?: string;
}) {
  const router = useRouter();
  const [charityId, setCharityId] = useState<string>(charities[0]?.id || "");
  const [sponsorType, setSponsorType] = useState<"charity" | "corporate_sponsor" | "government">("charity");
  const [sponsorName, setSponsorName] = useState("");
  const [busy, setBusy] = useState(false);

  const approve = async () => {
    if (!charityId) {
      toast.error("Select a charity / sponsor first");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const charityName =
      charities.find((c) => c.id === charityId)?.full_name || "Charity";
    const displayName = sponsorType !== "charity" && sponsorName.trim() ? sponsorName.trim() : charityName;

    const { error } = await supabase
      .from("cases")
      .update({
        status: "active",
        assigned_doctor_id: charityId,
        assigned_doctor_name: displayName,
        last_update: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", caseId);

    if (!error && patientId) {
      // Create charity_support record with sponsor classification
      await supabase.from("charity_support").insert({
        case_id: caseId,
        charity_id: charityId,
        support_type: "financial",
        status: "approved",
        sponsor_type: sponsorType,
        sponsor_name: sponsorType !== "charity" ? (sponsorName.trim() || null) : null,
      });
    }

    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Matched with ${displayName}`);
    router.refresh();
  };

  const decline = async () => {
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("cases")
      .update({
        status: "pending",
        last_update: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", caseId);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Case returned to queue");
    router.refresh();
  };

  return (
    <div className="space-y-2">
      <select
        value={charityId}
        onChange={(e) => setCharityId(e.target.value)}
        disabled={busy || charities.length === 0}
        className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 disabled:opacity-50"
      >
        {charities.length === 0 ? (
          <option>No registered charities yet</option>
        ) : (
          charities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.full_name || c.id.slice(0, 8)}
            </option>
          ))
        )}
      </select>

      <select
        value={sponsorType}
        onChange={(e) => setSponsorType(e.target.value as any)}
        disabled={busy}
        className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 disabled:opacity-50"
      >
        <option value="charity">Charity Organization</option>
        <option value="corporate_sponsor">Corporate Sponsor</option>
        <option value="government">Government Body</option>
      </select>

      {sponsorType !== "charity" && (
        <input
          type="text"
          placeholder="Sponsor name (optional)"
          value={sponsorName}
          onChange={(e) => setSponsorName(e.target.value)}
          disabled={busy}
          className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 disabled:opacity-50"
        />
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={approve}
          disabled={busy || charities.length === 0}
          className="inline-flex items-center justify-center gap-1.5 h-9 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
        >
          <Check className="w-3.5 h-3.5" /> Approve
        </button>
        <button
          type="button"
          onClick={decline}
          disabled={busy}
          className="inline-flex items-center justify-center gap-1.5 h-9 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
        >
          <XCircle className="w-3.5 h-3.5" /> Decline
        </button>
      </div>
    </div>
  );
}
