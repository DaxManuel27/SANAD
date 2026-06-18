import { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/libs/supabase/server";

export const metadata = { title: "Case Manager · SANAD" };

export default async function CaseManagerLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/case-manager");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["admin", "case_manager"].includes(profile.role)) {
    redirect("/dashboard");
  }

  return <>{children}</>;
}
