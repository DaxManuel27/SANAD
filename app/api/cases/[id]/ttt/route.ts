export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";
import { sendNotification } from "@/libs/notify";

// Government TTT (Treatment Travel Abroad) — SANADEE "Key source of business".
// Marks a case as routed for treatment abroad and records the government funding
// route via charity_support (sponsor_type = 'government'). Admin / case_manager only.
export async function POST(req: Request, { params: paramsP }: { params: Promise<{ id: string }> }) {
  const params = await paramsP;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: caller } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (!caller || !["admin", "case_manager"].includes(caller.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const country = String(body.country || "").trim();
    const status = String(body.status || "proposed").trim();
    const sponsorName = String(body.sponsorName || "Government TTT").trim();
    const notes = String(body.notes || "").trim();

    const validStatus = ["proposed", "approved", "in_progress", "completed"];
    if (!validStatus.includes(status)) {
      return NextResponse.json({ error: "Invalid TTT status" }, { status: 400 });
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
      .update({
        is_travel_abroad: true,
        treatment_country: country || null,
        ttt_status: status,
      })
      .eq("id", params.id)
      .select("user_id, title")
      .single();

    if (caseErr || !caseRow) {
      return NextResponse.json(
        { error: caseErr?.message || "Case not found" },
        { status: 400 }
      );
    }

    // Record the government funding route as a sponsor support record.
    await admin.from("charity_support").insert({
      case_id: params.id,
      charity_id: null,
      sponsor_type: "government",
      sponsor_name: sponsorName,
      support_type: "full",
      status: "pending",
      notes: notes || `Government TTT${country ? ` — ${country}` : ""}`,
    });

    await admin.from("case_reviews").insert({
      case_id: params.id,
      reviewer_id: user.id,
      review_type: "internal",
      notes: `Government TTT proposed${country ? ` to ${country}` : ""}. ${notes}`.trim(),
      outcome: "ttt_proposed",
    });

    await sendNotification({
      recipientId: caseRow.user_id,
      fromUserId: user.id,
      fromName: "SANAD Team",
      subject: "Treatment abroad is being arranged",
      content: `SANAD is arranging government-covered treatment travel abroad${
        country ? ` (${country})` : ""
      } for your case "${caseRow.title}". Your case manager will guide you through the next steps.`,
      relatedCaseId: params.id,
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("[cases/ttt] unexpected:", e);
    return NextResponse.json(
      { error: e?.message || "Unexpected server error." },
      { status: 500 }
    );
  }
}
