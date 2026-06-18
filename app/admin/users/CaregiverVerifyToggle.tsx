"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/libs/supabase/client";
import { BadgeCheck, X, Loader2 } from "lucide-react";

export default function CaregiverVerifyToggle({
  userId,
  isVerified,
}: {
  userId: string;
  isVerified: boolean;
}) {
  const router = useRouter();
  const [verified, setVerified] = useState(isVerified);
  const [saving, setSaving] = useState(false);

  const toggle = async () => {
    setSaving(true);
    const supabase = createClient();
    const now = new Date().toISOString();

    const { data: me } = await supabase.auth.getUser();

    if (verified) {
      // Revoke: clear verified_at
      await supabase
        .from("caregiver_profiles")
        .update({ verified_at: null, verified_by: null, updated_at: now })
        .eq("user_id", userId);
    } else {
      // Verify: upsert profile with verified_at
      await supabase
        .from("caregiver_profiles")
        .upsert(
          {
            user_id: userId,
            verified_at: now,
            verified_by: me.user?.id || null,
            updated_at: now,
          },
          { onConflict: "user_id" }
        );
    }

    setSaving(false);
    setVerified((v) => !v);
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={saving}
      title={verified ? "Revoke caregiver verification" : "Verify caregiver profile"}
      className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-50 ${
        verified
          ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
          : "bg-emerald-600 text-white hover:bg-emerald-700"
      }`}
    >
      {saving ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : verified ? (
        <X className="w-3 h-3" />
      ) : (
        <BadgeCheck className="w-3 h-3" />
      )}
      {verified ? "Revoke" : "Verify"}
    </button>
  );
}
