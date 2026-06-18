import { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/libs/supabase/server";

export const metadata = { title: "Insurance Portal · SANAD" };

export default async function InsurancePortalLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/insurance-portal");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["admin", "insurance_company"].includes(profile.role)) {
    redirect("/dashboard");
  }

  return <>{children}</>;
}
