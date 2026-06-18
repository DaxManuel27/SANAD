export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";

export async function POST(req: Request, { params: paramsP }: { params: Promise<{ id: string }> }) {
  const params = await paramsP;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reason } = await req.json();

  // Verify the case belongs to this user and is completed
  const { data: caseData } = await supabase
    .from("cases")
    .select("id, status, user_id")
    .eq("id", params.id)
    .single();

  if (!caseData) return NextResponse.json({ error: "Case not found" }, { status: 404 });
  if (caseData.user_id !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (caseData.status !== "completed") {
    return NextResponse.json({ error: "Only completed cases can be re-opened" }, { status: 400 });
  }

  const { error: caseError } = await supabase
    .from("cases")
    .update({ status: "under_review", updated_at: new Date().toISOString() })
    .eq("id", params.id);

  if (caseError) return NextResponse.json({ error: caseError.message }, { status: 500 });

  await supabase.from("case_reviews").insert({
    case_id: params.id,
    reviewer_id: user.id,
    review_type: "internal",
    notes: `Re-opened by patient. Reason: ${reason || "Unsatisfactory outcome"}`,
    outcome: "under_review",
  });

  await supabase.from("activity_log").insert({
    user_id: user.id,
    activity_type: "case_updated",
    title: "Case Re-opened",
    description: reason || "Patient requested re-review after unsatisfactory feedback",
    related_case_id: params.id,
  });

  return NextResponse.json({ ok: true });
}
