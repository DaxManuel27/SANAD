import { redirect } from "next/navigation";
import { createClient } from "@/libs/supabase/server";
import { decryptContentField } from "@/libs/encryption";
import DashboardClient from "./DashboardClient";

// Roles with dedicated portals — /dashboard bounces them to the right place
// instead of rendering the (patient/caregiver/charity) dashboard shell.
const ROLE_REDIRECTS: Record<string, string> = {
  admin: "/admin",
  case_manager: "/case-manager",
  nurse: "/nurse",
  insurance_company: "/insurance-portal",
  agent: "/agent",
};

export default async function Dashboard() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch user profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const userRole = profile?.role || "patient";

  // Redirect dedicated-portal roles
  if (ROLE_REDIRECTS[userRole]) redirect(ROLE_REDIRECTS[userRole]);

  // Fetch data based on role
  let cases: any[] = [];
  let messages: any[] = [];
  let activities: any[] = [];
  let allCases: any[] = [];
  let myPatients: any[] = [];
  let caregiverProfile: any = null;
  let earnings: any[] = [];
  let prescriptions: any[] = [];
  let labSchedules: any[] = [];
  let documents: any[] = [];
  const hasAccess: boolean = profile?.has_access ?? false;

  if (userRole === "patient") {
    // Patient: get their own cases
    const { data: patientCases } = await supabase
      .from("cases")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    cases = patientCases || [];

    const { data: patientMessages } = await supabase
      .from("messages")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10);
    messages = decryptContentField([...(patientMessages || [])]);

    const { data: patientActivities } = await supabase
      .from("activity_log")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5);
    activities = patientActivities || [];

    // Fetch prescriptions and lab schedules for chronic disease tabs
    const caseIds = (patientCases || []).map((c: any) => c.id);
    if (caseIds.length > 0) {
      const { data: rxData } = await supabase
        .from("prescriptions")
        .select("*, cases(title), prescription_deliveries(id, status, delivery_date, created_at)")
        .in("case_id", caseIds)
        .eq("is_active", true)
        .order("next_due_at", { ascending: true });
      prescriptions = rxData || [];

      const { data: labData } = await supabase
        .from("lab_schedules")
        .select("*, cases(title)")
        .in("case_id", caseIds)
        .neq("status", "cancelled")
        .order("due_date", { ascending: true });
      labSchedules = labData || [];
    }

    // Documents (all cases, not just chronic)
    const { data: docsData } = await supabase
      .from("documents")
      .select("*, cases(title)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    documents = docsData || [];

  } else if (userRole === "caregiver") {
    // Caregiver: only sees cases assigned to them by admin (no self-assign)

    const { data: assignedCases } = await supabase
      .from("cases")
      .select("*, profiles!cases_user_id_fkey(full_name, phone)")
      .eq("assigned_doctor_id", user.id)
      .order("created_at", { ascending: false });
    cases = assignedCases || [];

    // Fetch caregiver professional profile and earnings
    const { data: cgProfile } = await supabase
      .from("caregiver_profiles")
      .select("*")
      .eq("user_id", user.id)
      .single();
    caregiverProfile = cgProfile;

    const { data: cgEarnings } = await supabase
      .from("caregiver_earnings")
      .select("*, cases(title)")
      .eq("caregiver_id", user.id)
      .order("created_at", { ascending: false });
    earnings = cgEarnings || [];

  } else if (userRole === "charity") {
    // Charity: get all cases + their registered patients
    const { data: allPendingCases } = await supabase
      .from("cases")
      .select("*, profiles!cases_user_id_fkey(full_name)")
      .in("status", ["pending", "under_review", "external_review", "active"])
      .order("created_at", { ascending: false });
    allCases = allPendingCases || [];

    const { data: registeredPatients } = await supabase
      .from("profiles")
      .select("id, full_name, phone, created_at")
      .eq("registered_by_charity_id", user.id)
      .order("created_at", { ascending: false });
    myPatients = registeredPatients || [];
  }

  return (
    <DashboardClient
      user={user}
      profile={profile}
      cases={cases}
      allCases={allCases}
      myPatients={myPatients}
      messages={messages}
      activities={activities}
      userRole={userRole}
      caregiverProfile={caregiverProfile}
      earnings={earnings}
      prescriptions={prescriptions}
      labSchedules={labSchedules}
      documents={documents}
      hasAccess={hasAccess}
    />
  );
}
