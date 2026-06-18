"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/libs/supabase/client";
import { CheckCircle, X, Loader2 } from "lucide-react";

export default function ApproveInsuranceButton({ userId }: { userId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const approve = async () => {
    setLoading(true);
    const supabase = createClient();
    await supabase
      .from("profiles")
      .update({ registration_status: "active", updated_at: new Date().toISOString() })
      .eq("id", userId);

    // Send a password reset so they can set their own password
    await fetch("/api/admin/create-user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_password", user_id: userId }),
    });

    setLoading(false);
    router.refresh();
  };

  const reject = async () => {
    if (!confirm("Reject and delete this registration?")) return;
    setLoading(true);
    const supabase = createClient();
    await supabase.from("profiles").delete().eq("id", userId);
    setLoading(false);
    router.refresh();
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={approve}
        disabled={loading}
        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3" />}
        Approve
      </button>
      <button
        onClick={reject}
        disabled={loading}
        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-red-100 text-red-700 text-xs font-semibold hover:bg-red-200 disabled:opacity-50"
      >
        <X className="w-3 h-3" />
        Reject
      </button>
    </div>
  );
}
