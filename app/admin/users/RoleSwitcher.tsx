"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/libs/supabase/client";
import toast from "react-hot-toast";

const ROLES = ["patient", "caregiver", "charity", "case_manager", "nurse", "insurance_company", "agent", "admin"] as const;

export default function RoleSwitcher({
  userId,
  currentRole,
}: {
  userId: string;
  currentRole: string | null;
}) {
  const router = useRouter();
  const [role, setRole] = useState(currentRole || "patient");
  const [saving, setSaving] = useState(false);

  const update = async (newRole: string) => {
    setRole(newRole);
    if (newRole === currentRole) return;
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq("id", userId);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      setRole(currentRole || "patient");
    } else {
      toast.success("Role updated");
      router.refresh();
    }
  };

  return (
    <select
      value={role}
      onChange={(e) => update(e.target.value)}
      disabled={saving}
      className="h-9 px-3 w-full rounded-lg border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 disabled:opacity-50"
    >
      {ROLES.map((r) => (
        <option key={r} value={r}>
          {r}
        </option>
      ))}
    </select>
  );
}
