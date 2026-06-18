"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/libs/supabase/client";
import toast from "react-hot-toast";
import { Globe2, MapPin } from "lucide-react";

// SANADEE "International affiliation network": flags a provider as part of
// the international network so cases can be referred abroad.
export default function InternationalToggle({
  providerId,
  isInternational,
}: {
  providerId: string;
  isInternational: boolean;
}) {
  const router = useRouter();
  const [international, setInternational] = useState(isInternational);
  const [saving, setSaving] = useState(false);

  const toggle = async () => {
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("providers")
      .update({
        is_international: !international,
        updated_at: new Date().toISOString(),
      })
      .eq("id", providerId);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setInternational((v) => !v);
    toast.success(
      international
        ? "Moved to local network"
        : "Added to international network"
    );
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={saving}
      className={`w-full inline-flex items-center justify-center gap-2 h-9 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
        international
          ? "bg-indigo-100 text-indigo-700 hover:bg-indigo-200"
          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
      }`}
    >
      {international ? (
        <>
          <MapPin className="w-3.5 h-3.5" /> Move to local network
        </>
      ) : (
        <>
          <Globe2 className="w-3.5 h-3.5" /> Mark as international
        </>
      )}
    </button>
  );
}
