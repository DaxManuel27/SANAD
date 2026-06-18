import { redirect } from "next/navigation";
import { createClient } from "@/libs/supabase/server";
import NursePortal from "@/components/sanad/NursePortal";

export default async function NursePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  // Fetch cases assigned to this nurse
  const { data: cases } = await supabase
    .from("cases")
    .select(
      "*, profiles!cases_user_id_fkey(full_name, phone, email, preferred_language)"
    )
    .eq("assigned_nurse_id", user.id)
    .order("nurse_assigned_at", { ascending: false });

  const caseIds = (cases || []).map((c: any) => c.id);

  // Fetch contact events (nurse_contacted) for these cases
  let contactEvents: any[] = [];
  if (caseIds.length > 0) {
    const { data } = await supabase
      .from("case_sla_events")
      .select("*")
      .in("case_id", caseIds)
      .eq("event_type", "nurse_contacted")
      .order("created_at", { ascending: false });
    contactEvents = data || [];
  }

  // Fetch prescriptions and lab schedules for chronic cases
  const chronicCaseIds = (cases || []).filter((c: any) => c.is_chronic).map((c: any) => c.id);
  let prescriptions: any[] = [];
  let labSchedules: any[] = [];
  if (chronicCaseIds.length > 0) {
    const { data: rxData } = await supabase
      .from("prescriptions")
      .select("*, cases(title)")
      .in("case_id", chronicCaseIds)
      .eq("is_active", true)
      .order("next_due_at", { ascending: true });
    prescriptions = rxData || [];

    const { data: labData } = await supabase
      .from("lab_schedules")
      .select("*, cases(title)")
      .in("case_id", chronicCaseIds)
      .in("status", ["pending", "overdue"])
      .order("due_date", { ascending: true });
    labSchedules = labData || [];
  }

  return (
    <NursePortal
      user={user}
      profile={profile}
      cases={cases || []}
      contactEvents={contactEvents}
      prescriptions={prescriptions}
      labSchedules={labSchedules}
    />
  );
}
