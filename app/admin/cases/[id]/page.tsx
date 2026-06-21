import { createClient } from "@/libs/supabase/server";
import { notFound, redirect } from "next/navigation";
import CaseReviewPanel from "./CaseReviewPanel";

export const metadata = { title: "Case Review · Admin · SANAD" };

export default async function AdminCaseDetailPage({
  params: paramsP,
}: {
  params: Promise<{ id: string }>;
}) {
  const params = await paramsP;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["admin", "case_manager", "nurse"].includes(profile.role)) {
    redirect("/dashboard");
  }

  const { data: caseData } = await supabase
    .from("cases")
    .select("*, profiles!cases_user_id_fkey(full_name, phone, email, date_of_birth, gender, nationality, emirate, city_area, preferred_language, profile_complete, registered_by_charity_id)")
    .eq("id", params.id)
    .single();

  if (!caseData) notFound();

  const { data: reviews } = await supabase
    .from("case_reviews")
    .select("*, profiles!case_reviews_reviewer_id_fkey(full_name, role)")
    .eq("case_id", params.id)
    .order("created_at", { ascending: false });

  // Fetch caregivers for assignment dropdown — join specialty for filtering
  const { data: caregivers } = await supabase
    .from("profiles")
    // caregiver_profiles has two FKs to profiles (user_id + verified_by);
    // embed via the user_id relationship explicitly to avoid ambiguity.
    .select("id, full_name, caregiver_profiles!user_id(specialty, verified_at)")
    .eq("role", "caregiver")
    .order("full_name");

  // Fetch charities for matching
  const { data: charities } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "charity")
    .order("full_name");

  // Fetch nurses for assignment
  const { data: nurses } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "nurse")
    .order("full_name");

  // Fetch case managers for assignment
  const { data: caseManagers } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "case_manager")
    .order("full_name");

  // Fetch documents uploaded for this case
  const { data: documents } = await supabase
    .from("documents")
    .select("id, file_name, file_type, file_url, document_type, document_date, created_at")
    .eq("case_id", params.id)
    .order("created_at", { ascending: false });

  // Fetch follow-ups for this case
  const { data: followUps } = await supabase
    .from("follow_ups")
    .select("id, scheduled_at, type, notes, status")
    .eq("case_id", params.id)
    .order("scheduled_at", { ascending: true });

  // Fetch case financials record
  const { data: caseFinancial } = await supabase
    .from("case_financials")
    // select * so the co-pay split columns (phase13) are picked up without
    // breaking the page if that migration has not been applied yet.
    .select("*")
    .eq("case_id", params.id)
    .maybeSingle();

  // Fetch prescriptions (Phase 5.1)
  const { data: prescriptions } = await supabase
    .from("prescriptions")
    .select("id, medication, dosage, instructions, refill_frequency_days, last_dispensed_at, next_due_at, is_active, created_at")
    .eq("case_id", params.id)
    .order("created_at", { ascending: false });

  // Fetch lab schedules (Phase 5.1)
  const { data: labSchedules } = await supabase
    .from("lab_schedules")
    .select("id, test_type, due_date, status, results_url, notes, created_at")
    .eq("case_id", params.id)
    .order("due_date", { ascending: true });

  // Fetch charity support records (HCO→Charity flow: endorsements + approvals)
  const { data: charitySupport } = await supabase
    .from("charity_support")
    .select("id, charity_id, amount_aed, support_type, status, endorsed_at, sponsor_type, sponsor_name, created_at, profiles!charity_support_charity_id_fkey(full_name)")
    .eq("case_id", params.id)
    .order("created_at", { ascending: false });

  // Fetch international providers for the international-referral option
  // (SANADEE "International affiliation network")
  const { data: internationalProviders } = await supabase
    .from("providers")
    .select("id, name, specialty, type, country")
    .eq("is_international", true)
    .order("name");

  // Fetch referring provider when the case came from an HCO
  let referringProvider = null;
  if (caseData.referring_provider_id) {
    const { data } = await supabase
      .from("providers")
      .select("id, name, type, location")
      .eq("id", caseData.referring_provider_id)
      .maybeSingle();
    referringProvider = data;
  }

  return (
    <CaseReviewPanel
      caseData={caseData}
      reviews={reviews || []}
      caregivers={caregivers || []}
      charities={charities || []}
      nurses={nurses || []}
      caseManagers={caseManagers || []}
      reviewerId={user.id}
      documents={documents || []}
      followUps={followUps || []}
      caseFinancial={caseFinancial || null}
      prescriptions={prescriptions || []}
      labSchedules={labSchedules || []}
      charitySupport={charitySupport || []}
      referringProvider={referringProvider}
      internationalProviders={internationalProviders || []}
    />
  );
}
