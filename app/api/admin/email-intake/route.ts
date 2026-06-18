export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";
import { sendNotification } from "@/libs/notify";

// Admin triage of the email-intake queue: convert a pending intake into a
// case (linking it to a patient) or dismiss it.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (callerProfile?.role !== "admin") {
    return NextResponse.json({ error: "Admin only" }, { status: 403 });
  }

  const { intakeId, action, patientEmail } = await req.json();
  if (!intakeId || !["convert", "dismiss"].includes(action)) {
    return NextResponse.json(
      { error: "intakeId and action ('convert' | 'dismiss') are required" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: intake } = await admin
    .from("email_intakes")
    .select("*")
    .eq("id", intakeId)
    .single();

  if (!intake) {
    return NextResponse.json({ error: "Intake not found" }, { status: 404 });
  }
  if (intake.status !== "pending") {
    return NextResponse.json({ error: `Intake already ${intake.status}` }, { status: 409 });
  }

  if (action === "dismiss") {
    await admin.from("email_intakes").update({ status: "dismissed" }).eq("id", intakeId);
    return NextResponse.json({ ok: true });
  }

  // Convert: resolve the patient — pre-matched, or looked up by the email
  // the admin supplied.
  let patientId = intake.matched_user_id as string | null;
  if (!patientId) {
    const lookupEmail = String(patientEmail || intake.from_email).trim().toLowerCase();
    const { data: profile } = await admin
      .from("profiles")
      .select("id, role")
      .ilike("email", lookupEmail)
      .maybeSingle();
    if (!profile || profile.role !== "patient") {
      return NextResponse.json(
        { error: `No patient account found for ${lookupEmail}. Register the patient first.` },
        { status: 404 }
      );
    }
    patientId = profile.id;
  }

  const subject = intake.subject || "Case request via email";
  const { data: caseRow, error: caseErr } = await admin
    .from("cases")
    .insert({
      user_id: patientId,
      title: subject,
      medical_condition: subject,
      detailed_description: intake.body || null,
      urgency_level: "medium",
      referral_source: "email",
      status: "pending",
      progress: 10,
      next_step: "Awaiting SANAD review",
    })
    .select()
    .single();

  if (caseErr || !caseRow) {
    return NextResponse.json(
      { error: caseErr?.message || "Failed to create case" },
      { status: 500 }
    );
  }

  await admin.from("activity_log").insert({
    user_id: patientId,
    activity_type: "case_submitted",
    title: "Case Created from Email",
    description: subject,
    related_case_id: caseRow.id,
  });

  await admin
    .from("email_intakes")
    .update({ status: "converted", case_id: caseRow.id, matched_user_id: patientId })
    .eq("id", intakeId);

  await sendNotification({
    recipientId: patientId,
    fromUserId: user.id,
    subject: `Case received: ${subject}`,
    content:
      `Thank you for contacting SANAD by email. We've opened a case "${subject}" from your message. ` +
      `A SANAD nurse will contact you within 24 hours. You can track progress from your dashboard.`,
    relatedCaseId: caseRow.id,
    ctaLabel: "Track My Case",
  });

  return NextResponse.json({ ok: true, caseId: caseRow.id });
}
