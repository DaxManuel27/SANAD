import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";
import { sendNotification } from "@/libs/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Charity endorses a case referred by an HCO (SANADEE charity pillar,
 * HCO → Charity flow): "SANADEE to contact the charity organization → Charity to
 * endorse the case → SANADEE to close the case once accepted in the HCO".
 *
 * Service role is required because charities cannot UPDATE `cases` under RLS;
 * endorsement must advance the case lifecycle so SANAD gets a clear signal to
 * close it once the patient is accepted at the HCO.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role, full_name")
      .eq("id", user.id)
      .single();

    if (!callerProfile || !["charity", "admin"].includes(callerProfile.role)) {
      return NextResponse.json({ error: "Charity or admin only" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const caseId = String(body.caseId || "").trim();
    const amount = body.amount != null && body.amount !== "" ? Number(body.amount) : null;
    const sponsorType = ["charity", "corporate_sponsor", "government"].includes(body.sponsorType)
      ? body.sponsorType
      : "charity";
    const sponsorName = body.sponsorName ? String(body.sponsorName).trim() : null;

    if (!caseId) {
      return NextResponse.json({ error: "caseId is required" }, { status: 400 });
    }

    let admin;
    try {
      admin = createAdminClient();
    } catch {
      return NextResponse.json(
        { error: "Server is missing SUPABASE_SERVICE_ROLE_KEY." },
        { status: 503 }
      );
    }

    const { data: caseRow, error: caseErr } = await admin
      .from("cases")
      .select("id, user_id, title, referral_source, progress, status")
      .eq("id", caseId)
      .single();

    if (caseErr || !caseRow) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const charityName = callerProfile.full_name || "A charity partner";

    // 1. Record the endorsement.
    const { error: supportErr } = await admin.from("charity_support").insert({
      case_id: caseId,
      charity_id: user.id,
      amount_aed: amount,
      support_type: "full",
      status: "endorsed",
      endorsed_at: new Date().toISOString(),
      sponsor_type: sponsorType,
      sponsor_name: sponsorType !== "charity" ? sponsorName : null,
    });
    if (supportErr) {
      return NextResponse.json({ error: supportErr.message }, { status: 400 });
    }

    // 2. Advance the case so SANAD can close it once the HCO accepts the patient.
    await admin
      .from("cases")
      .update({
        progress: Math.max(Number(caseRow.progress) || 0, 70),
        next_step: "Endorsed by charity — awaiting HCO acceptance; SANAD to confirm and close",
        last_update: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", caseId);

    // 3. Audit trail.
    await admin.from("activity_log").insert({
      user_id: caseRow.user_id,
      activity_type: "charity_support",
      title: "Case Endorsed by Charity",
      description: `${charityName} endorsed this case (HCO → Charity flow)`,
      related_case_id: caseId,
    });

    // 4. Notify the patient (content encrypted at rest by the notify layer).
    await sendNotification({
      recipientId: caseRow.user_id,
      fromUserId: user.id,
      fromName: charityName,
      subject: "Your case has been endorsed",
      content: `${charityName} has endorsed your medical case. SANAD will coordinate with your healthcare provider and confirm your acceptance for treatment.`,
      relatedCaseId: caseId,
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("[charity/endorse-case] unexpected:", e);
    return NextResponse.json({ error: e?.message || "Unexpected server error." }, { status: 500 });
  }
}
