export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { case_id, caregiver_rating, care_quality_rating, comments } = await req.json();

  if (!case_id || !caregiver_rating || !care_quality_rating) {
    return NextResponse.json({ error: "case_id, caregiver_rating, and care_quality_rating are required" }, { status: 400 });
  }

  // Verify the case belongs to this user and is completed
  const { data: caseData } = await supabase
    .from("cases")
    .select("id, status")
    .eq("id", case_id)
    .eq("user_id", user.id)
    .single();

  if (!caseData) return NextResponse.json({ error: "Case not found" }, { status: 404 });
  if (caseData.status !== "completed") {
    return NextResponse.json({ error: "Feedback can only be submitted for completed cases" }, { status: 400 });
  }

  const { error } = await supabase
    .from("case_feedback")
    .upsert(
      {
        case_id,
        patient_id: user.id,
        caregiver_rating: Number(caregiver_rating),
        care_quality_rating: Number(care_quality_rating),
        comments: comments?.trim() || null,
      },
      { onConflict: "case_id,patient_id" }
    );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
