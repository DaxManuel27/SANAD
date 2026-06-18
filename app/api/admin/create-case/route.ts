import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";
import { sendNotification } from "@/libs/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Admin creates a case on behalf of a patient referred by an HCO
// (SANADEE charity pillar, HCO → Charity flow). Service role is required
// because cases RLS only allows users to insert their own cases.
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

    if (callerProfile?.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden — admin only" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const patientId = String(body.patientId || "").trim();
    const providerId = String(body.providerId || "").trim();
    const title = String(body.title || "").trim();
    const icdCategory = String(body.icdCategory || "").trim();
    const icdCode = String(body.icdCode || "").trim();
    const caseCategory = body.caseCategory === "er" ? "er" : "cold";
    const description = String(body.description || "").trim();
    const urgency = String(body.urgency || "medium").trim();
    const affordabilityLevel = String(body.affordabilityLevel || "none").trim();

    if (!patientId || !providerId || !title) {
      return NextResponse.json(
        { error: "Patient, referring HCO, and title are required." },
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
            "Server is missing SUPABASE_SERVICE_ROLE_KEY. Add it to .env.local to enable admin-created cases.",
        },
        { status: 503 }
      );
    }

    const { data: caseRow, error: insertErr } = await admin
      .from("cases")
      .insert({
        user_id: patientId,
        title,
        medical_condition: icdCategory || title,
        icd_category: icdCategory || null,
        icd_code: icdCode || null,
        case_category: caseCategory,
        detailed_description: description || null,
        urgency_level: urgency,
        payment_type: "charity",
        affordability_level: affordabilityLevel,
        needs_charity_matching: true,
        referral_source: "hco",
        referring_provider_id: providerId,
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
      title: "Case Created from HCO Referral",
      description: title,
      related_case_id: caseRow.id,
    });

    await sendNotification({
      recipientId: patientId,
      fromUserId: user.id,
      fromName: "SANAD Team",
      subject: "A case has been opened for you",
      content: `SANAD has opened a case on your behalf following a referral from your healthcare provider: "${title}". Our team is reviewing it and will contact you with next steps.`,
      relatedCaseId: caseRow.id,
    });

    return NextResponse.json({ ok: true, caseId: caseRow.id });
  } catch (e: any) {
    console.error("[admin/create-case] unexpected:", e);
    return NextResponse.json(
      { error: e?.message || "Unexpected server error." },
      { status: 500 }
    );
  }
}
