export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["nurse", "admin", "case_manager"].includes(profile.role)) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const { prescription_id, status, delivery_date, notes } = await req.json();
  if (!prescription_id || !status) {
    return NextResponse.json({ error: "prescription_id and status required" }, { status: 400 });
  }

  const now = new Date().toISOString();

  // Upsert: update existing pending delivery or create new
  const { data: existing } = await supabase
    .from("prescription_deliveries")
    .select("id")
    .eq("prescription_id", prescription_id)
    .in("status", ["pending", "dispatched"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("prescription_deliveries")
      .update({ status, delivery_date: delivery_date || null, notes: notes || null, updated_at: now })
      .eq("id", existing.id);
  } else {
    await supabase.from("prescription_deliveries").insert({
      prescription_id,
      status,
      delivery_date: delivery_date || null,
      notes: notes || null,
      created_by: user.id,
    });
  }

  return NextResponse.json({ ok: true });
}
