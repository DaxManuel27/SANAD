export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/libs/supabase/admin";
import { sendNotification } from "@/libs/notify";

// Email-to-case intake (SANADEE access channels: platform / call centre /
// email). Receives inbound email via a forwarding webhook (e.g. Resend
// inbound or any provider that can POST JSON) secured by a shared secret.
//
// Payload: { from, fromName?, subject?, text? | html? }
// - Sender matches a patient profile → a pending case is created and the
//   patient gets the standard submission confirmation.
// - No match → the email lands in the admin "Email Intake" queue
//   (/admin/intake) for manual linking or dismissal.
export async function POST(req: Request) {
  const secret = process.env.EMAIL_INTAKE_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Email intake is not configured (EMAIL_INTAKE_SECRET missing)" },
      { status: 503 }
    );
  }
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = await req.json().catch(() => ({}));
  const from = String(payload.from || "").trim().toLowerCase();
  const fromName = String(payload.fromName || "").trim() || null;
  const subject = String(payload.subject || "").trim() || "Case request via email";
  const body = String(payload.text || payload.html || "").trim();

  if (!from) {
    return NextResponse.json({ error: "from is required" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Try to match the sender to an existing patient profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .ilike("email", from)
    .maybeSingle();

  if (profile && profile.role === "patient") {
    const { data: caseRow, error: caseErr } = await supabase
      .from("cases")
      .insert({
        user_id: profile.id,
        title: subject,
        medical_condition: subject,
        detailed_description: body || null,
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

    await supabase.from("activity_log").insert({
      user_id: profile.id,
      activity_type: "case_submitted",
      title: "Case Created from Email",
      description: subject,
      related_case_id: caseRow.id,
    });

    // Audit-trail row for the intake itself
    await supabase.from("email_intakes").insert({
      from_email: from,
      from_name: fromName,
      subject,
      body,
      matched_user_id: profile.id,
      case_id: caseRow.id,
      status: "converted",
    });

    await sendNotification({
      recipientId: profile.id,
      subject: `Case received: ${subject}`,
      content:
        `Thank you for contacting SANAD by email. We've opened a case "${subject}" from your message. ` +
        `A SANAD nurse will contact you within 24 hours. You can track progress from your dashboard.`,
      relatedCaseId: caseRow.id,
      ctaLabel: "Track My Case",
    });

    return NextResponse.json({ ok: true, matched: true, caseId: caseRow.id });
  }

  // Unknown sender → queue for admin triage
  const { error: intakeErr } = await supabase.from("email_intakes").insert({
    from_email: from,
    from_name: fromName,
    subject,
    body,
    status: "pending",
  });

  if (intakeErr) {
    return NextResponse.json({ error: intakeErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, matched: false });
}
