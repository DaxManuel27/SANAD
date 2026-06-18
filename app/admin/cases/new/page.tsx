import { createClient } from "@/libs/supabase/server";
import HcoReferralForm from "./HcoReferralForm";

export const metadata = { title: "New Case (HCO Referral) · Admin · SANAD" };

export default async function AdminNewCasePage() {
  const supabase = await createClient();

  const { data: patients } = await supabase
    .from("profiles")
    .select("id, full_name, phone")
    .eq("role", "patient")
    .order("full_name", { ascending: true })
    .limit(500);

  const { data: providers } = await supabase
    .from("providers")
    .select("id, name, type, location")
    .in("type", ["hospital", "clinic"])
    .order("name", { ascending: true })
    .limit(500);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">New Case — HCO Referral</h1>
        <p className="text-sm text-slate-500 mt-1">
          Open a case on behalf of a low-affordability patient referred by a healthcare
          organization. The case is flagged for charity matching so a charity can endorse it.
        </p>
      </div>
      <HcoReferralForm patients={patients || []} providers={providers || []} />
    </div>
  );
}
