export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || !["admin", "case_manager"].includes(profile.role)) {
      return NextResponse.json({ error: "Only admins and case managers can schedule follow-ups" }, { status: 403 });
    }

    const { caseId, scheduledAt, type, notes } = await req.json();
    if (!caseId || !scheduledAt || !type) {
      return NextResponse.json({ error: "caseId, scheduledAt, and type are required" }, { status: 400 });
    }

    const { data, error } = await supabase.from("follow_ups").insert({
      case_id: caseId,
      scheduled_at: scheduledAt,
      type,
      notes: notes?.trim() || null,
      created_by: user.id,
      status: "pending",
    }).select().single();

    if (error) throw error;

    return NextResponse.json({ success: true, followUp: data });
  } catch (err: any) {
    console.error("Error creating follow-up:", err);
    return NextResponse.json({ error: err.message || "Failed to create follow-up" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id, status } = await req.json();
    if (!id || !status) {
      return NextResponse.json({ error: "id and status are required" }, { status: 400 });
    }

    const { error } = await supabase
      .from("follow_ups")
      .update({ status, sent_at: status === "done" ? new Date().toISOString() : null })
      .eq("id", id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
