"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/libs/supabase/client";
import toast from "react-hot-toast";
import { CheckCircle2, X } from "lucide-react";

export default function VerifyToggle({
  providerId,
  isVerified,
}: {
  providerId: string;
  isVerified: boolean;
}) {
  const router = useRouter();
  const [verified, setVerified] = useState(isVerified);
  const [saving, setSaving] = useState(false);

  const toggle = async () => {
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("providers")
      .update({
        is_verified: !verified,
        updated_at: new Date().toISOString(),
      })
      .eq("id", providerId);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setVerified((v) => !v);
    toast.success(verified ? "Verification revoked" : "Provider verified");
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={saving}
      className={`w-full inline-flex items-center justify-center gap-2 h-9 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
        verified
          ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
          : "bg-emerald-600 text-white hover:bg-emerald-700"
      }`}
    >
      {verified ? (
        <>
          <X className="w-3.5 h-3.5" /> Revoke verification
        </>
      ) : (
        <>
          <CheckCircle2 className="w-3.5 h-3.5" /> Verify provider
        </>
      )}
    </button>
  );
}
