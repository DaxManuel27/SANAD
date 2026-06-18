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

  if (!profile || profile.role !== "charity") {
    return NextResponse.json({ error: "Charity only" }, { status: 403 });
  }

  const body = await req.json();
  const { disease_areas, emirates, max_support_amount_aed, support_types, is_active } = body;

  const { error } = await supabase
    .from("charity_preferences")
    .upsert(
      {
        charity_id: user.id,
        disease_areas: Array.isArray(disease_areas) ? disease_areas : [],
        emirates: Array.isArray(emirates) ? emirates : [],
        max_support_amount_aed: max_support_amount_aed ? Number(max_support_amount_aed) : null,
        support_types: Array.isArray(support_types) ? support_types : [],
        is_active: is_active !== undefined ? Boolean(is_active) : true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "charity_id" }
    );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data } = await supabase
    .from("charity_preferences")
    .select("*")
    .eq("charity_id", user.id)
    .maybeSingle();

  return NextResponse.json({ data });
}
