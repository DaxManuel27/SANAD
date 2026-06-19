export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { sendNotification } from "@/libs/notify";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["nurse", "admin", "case_manager"].includes(profile.role)) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const { lab_schedule_id, notes } = await req.json();
  if (!lab_schedule_id) {
    return NextResponse.json({ error: "lab_schedule_id required" }, { status: 400 });
  }

  const now = new Date().toISOString();

  // Fetch the lab schedule + case info
  const { data: lab } = await supabase
    .from("lab_schedules")
    .select("*, cases(id, user_id, title, nurse_id, case_manager_id)")
    .eq("id", lab_schedule_id)
    .single();

  if (!lab) return NextResponse.json({ error: "Lab schedule not found" }, { status: 404 });

  // Mark abnormal
  await supabase
    .from("lab_schedules")
    .update({
      is_abnormal: true,
      abnormal_notes: notes || null,
      escalation_triggered_at: now,
      updated_at: now,
    })
    .eq("id", lab_schedule_id);

  const caseId = (lab.cases as any)?.id;
  const patientId = (lab.cases as any)?.user_id;
  const caseTitle = (lab.cases as any)?.title || "your case";

  if (caseId) {
    // Create a case review record
    await supabase.from("case_reviews").insert({
      case_id: caseId,
      reviewer_id: user.id,
      review_type: "internal",
      notes: `Abnormal lab result flagged: ${lab.test_name}. ${notes || ""}`.trim(),
      outcome: "urgent_follow_up",
    });

    // Log SLA event
    await supabase.from("case_sla_events").insert({
      case_id: caseId,
      event_type: "abnormal_lab_flagged",
      actor_id: user.id,
      notes: `Abnormal result: ${lab.test_name}`,
      target_hours: 168, // 1 week for new consultation
    });

    // Notify patient (in-app + email + WhatsApp when configured — BUPA
    // flowchart: abnormal result triggers urgent patient contact)
    if (patientId) {
      await sendNotification({
        recipientId: patientId,
        fromUserId: user.id,
        subject: `Abnormal lab result — ${lab.test_name}`,
        content: `Your recent lab test (${lab.test_name}) has returned an abnormal result. Your care team has been notified and will contact you to arrange a follow-up consultation. ${notes ? `\n\nNote: ${notes}` : ""}`,
        isUrgent: true,
        relatedCaseId: caseId,
        whatsappKind: "lab_result",
        whatsappDetail: lab.test_name,
      });
    }

    // Notify the case manager so the 1-week consultation SLA can start
    const caseManagerId = (lab.cases as any)?.case_manager_id;
    if (caseManagerId) {
      await sendNotification({
        recipientId: caseManagerId,
        fromUserId: user.id,
        subject: `Abnormal lab flagged — ${caseTitle}`,
        content: `An abnormal result for ${lab.test_name} was flagged on case "${caseTitle}". Per the chronic-care workflow, a new doctor consultation should be arranged within 1 week. ${notes ? `\n\nNurse note: ${notes}` : ""}`,
        isUrgent: true,
        relatedCaseId: caseId,
        ctaLabel: "Open Case Manager Portal",
        ctaUrl: `${process.env.NEXT_PUBLIC_SITE_URL || "https://sanad.health"}/case-manager`,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
