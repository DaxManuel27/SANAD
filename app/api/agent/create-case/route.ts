import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";
import { sendNotification } from "@/libs/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Call-centre agent logs a case on behalf of a patient who reached SANAD via
// the toll-free number (SANADEE: platform / call centre / email access channels).
// Mirrors app/api/admin/create-case but creates/links the patient account first
// and stamps the case with intake_channel = 'call_centre'.
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!callerProfile || !["agent", "admin"].includes(callerProfile.role)) {
      return NextResponse.json(
        { error: "Forbidden — call-centre agents only" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim();
    const phone = String(body.phone || "").trim();
    const title = String(body.title || "").trim();
    const condition = String(body.condition || "").trim();
    const description = String(body.description || "").trim();
    const urgency = String(body.urgency || "medium").trim();

    if (!fullName || !email || !title) {
      return NextResponse.json(
        { error: "Caller name, email, and a short case title are required." },
        { status: 400 }
      );
    }

    let admin;
    try {
      admin = createAdminClient();
    } catch (e: any) {
      return NextResponse.json(
        {
          error:
            "Server is missing SUPABASE_SERVICE_ROLE_KEY. Add it to .env.local to enable call-centre intake.",
        },
        { status: 503 }
      );
    }

    // Find or create the patient account by email.
    let patientId: string;
    const { data: createdUser, error: createError } =
      await admin.auth.admin.createUser({
        email,
        email_confirm: false,
        user_metadata: { full_name: fullName, phone: phone || null, role: "patient" },
      });

    if (createError) {
      if (!createError.message?.includes("already")) throw createError;
      // Existing user — look up their profile id by email.
      const { data: existing } = await admin
        .from("profiles")
        .select("id")
        .eq("email", email)
        .single();
      if (!existing) {
        return NextResponse.json(
          { error: "A user with this email exists but no profile was found." },
          { status: 409 }
        );
      }
      patientId = existing.id;
    } else {
      patientId = createdUser.user.id;
      await admin
        .from("profiles")
        .update({
          full_name: fullName,
          email,
          phone: phone || null,
          role: "patient",
        })
        .eq("id", patientId);
      // Invite so the patient can claim their account.
      await admin.auth.admin.inviteUserByEmail(email, {
        data: { full_name: fullName, role: "patient" },
      });
    }

    const { data: caseRow, error: insertErr } = await admin
      .from("cases")
      .insert({
        user_id: patientId,
        title,
        medical_condition: condition || title,
        detailed_description: description || null,
        urgency_level: urgency,
        intake_channel: "call_centre",
        referral_source: "call_centre",
        status: "pending",
        progress: 10,
        next_step: "Awaiting SANAD review",
      })
      .select()
      .single();

    if (insertErr || !caseRow) {
      return NextResponse.json(
        { error: insertErr?.message || "Failed to create case." },
        { status: 400 }
      );
    }

    await admin.from("activity_log").insert({
      user_id: patientId,
      activity_type: "case_submitted",
      title: "Case Logged via Call Centre",
      description: title,
      related_case_id: caseRow.id,
    });

    await sendNotification({
      recipientId: patientId,
      fromUserId: user.id,
      fromName: "SANAD Team",
      subject: "We've logged your call",
      content: `Thank you for calling SANAD. We've opened a case for you: "${title}". Our team is reviewing it and a nurse will contact you shortly.`,
      relatedCaseId: caseRow.id,
    });

    return NextResponse.json({ ok: true, caseId: caseRow.id });
  } catch (e: any) {
    console.error("[agent/create-case] unexpected:", e);
    return NextResponse.json(
      { error: e?.message || "Unexpected server error." },
      { status: 500 }
    );
  }
}
