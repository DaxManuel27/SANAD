export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";

export async function GET(req: Request, { params: paramsP }: { params: Promise<{ id: string }> }) {
  const params = await paramsP;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: reviewers, error } = await supabase
    .from("external_reviewers")
    .select("*")
    .eq("case_id", params.id)
    .order("created_at", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(reviewers || []);
}

export async function POST(req: Request, { params: paramsP }: { params: Promise<{ id: string }> }) {
  const params = await paramsP;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reviewer_name, specialization, notes } = await req.json();
  if (!reviewer_name) return NextResponse.json({ error: "reviewer_name required" }, { status: 400 });

  const { data, error } = await supabase.from("external_reviewers").insert({
    case_id: params.id,
    reviewer_name,
    specialization: specialization || null,
    notes: notes || null,
    created_by: user.id,
  }).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function PATCH(req: Request, { params: paramsP }: { params: Promise<{ id: string }> }) {
  const params = await paramsP;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reviewer_id, notes } = await req.json();
  if (!reviewer_id) return NextResponse.json({ error: "reviewer_id required" }, { status: 400 });

  const { error } = await supabase
    .from("external_reviewers")
    .update({ reviewed_at: new Date().toISOString(), notes: notes || null })
    .eq("id", reviewer_id)
    .eq("case_id", params.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
