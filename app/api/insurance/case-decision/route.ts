export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { encryptMessage } from "@/libs/encryption";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();

  if (!profile || !["insurance_company", "admin"].includes(profile.role)) {
    return NextResponse.json({ error: "Insurance or admin only" }, { status: 403 });
  }

  const { case_id, decision, notes } = await req.json();
  if (!case_id || !decision || !["approved", "rejected"].includes(decision)) {
    return NextResponse.json({ error: "case_id and decision (approved|rejected) are required" }, { status: 400 });
  }

  const now = new Date().toISOString();

  // Update the case
  const { error } = await supabase
    .from("cases")
    .update({
      insurer_decision: decision,
      insurer_decision_notes: notes || null,
      insurer_decided_at: now,
      updated_at: now,
    })
    .eq("id", case_id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Fetch case for patient notification
  const { data: caseData } = await supabase
    .from("cases")
    .select("user_id, title")
    .eq("id", case_id)
    .single();

  if (caseData?.user_id) {
    const decisionLabel = decision === "approved" ? "approved" : "declined";
    await supabase.from("messages").insert({
      user_id: caseData.user_id,
      from_name: profile.full_name || "Insurance Team",
      from_user_id: user.id,
      subject: `Insurance decision: ${decisionLabel}`,
      content: encryptMessage(`Your insurance coverage request for "${caseData.title}" has been ${decisionLabel}.${notes ? `\n\nNotes: ${notes}` : ""}`),
      is_urgent: decision === "rejected",
      related_case_id: case_id,
    });

    await supabase.from("activity_log").insert({
      user_id: caseData.user_id,
      activity_type: "case_updated",
      title: `Insurance ${decisionLabel}`,
      description: `${profile.full_name || "Insurer"} ${decisionLabel} your insurance coverage request.`,
      related_case_id: case_id,
    });
  }

  return NextResponse.json({ ok: true });
}
