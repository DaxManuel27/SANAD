import { redirect } from "next/navigation";
import { createClient } from "@/libs/supabase/server";
import InsurancePortal from "@/components/sanad/InsurancePortal";

export default async function InsurancePortalPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  // Fetch all agreements for this insurer, joined with patient profile
  const { data: agreements } = await supabase
    .from("insurance_agreements")
    .select("*, profiles!insurance_agreements_patient_id_fkey(id, full_name, phone, email, created_at)")
    .eq("insurance_company_id", user.id)
    .order("created_at", { ascending: false });

  // Fetch cases linked to this insurer
  const { data: cases } = await supabase
    .from("cases")
    .select("*, profiles!cases_user_id_fkey(full_name, phone)")
    .eq("insurance_company_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <InsurancePortal
      user={user}
      profile={profile}
      agreements={agreements || []}
      cases={cases || []}
    />
  );
}
