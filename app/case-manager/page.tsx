import { redirect } from "next/navigation";
import { createClient } from "@/libs/supabase/server";
import CaseManagerPortal from "@/components/sanad/CaseManagerPortal";

export default async function CaseManagerPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  // Fetch cases assigned to this case manager
  const { data: cases } = await supabase
    .from("cases")
    .select(
      "*, profiles!cases_user_id_fkey(full_name, phone, email)"
    )
    .eq("assigned_case_manager_id", user.id)
    .order("cm_assigned_at", { ascending: false });

  const caseIds = (cases || []).map((c: any) => c.id);

  // Fetch SLA events for all assigned cases
  let slaEvents: any[] = [];
  if (caseIds.length > 0) {
    const { data } = await supabase
      .from("case_sla_events")
      .select("*")
      .in("case_id", caseIds)
      .order("created_at", { ascending: false });
    slaEvents = data || [];
  }

  return (
    <CaseManagerPortal
      user={user}
      profile={profile}
      cases={cases || []}
      slaEvents={slaEvents}
    />
  );
}
