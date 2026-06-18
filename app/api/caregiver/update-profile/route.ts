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

  if (!profile || profile.role !== "caregiver") {
    return NextResponse.json({ error: "Caregiver only" }, { status: 403 });
  }

  const body = await req.json();
  const {
    specialty,
    license_number,
    languages,
    bio,
    consultation_fee_aed,
    availability,
  } = body;

  const now = new Date().toISOString();

  const { error } = await supabase
    .from("caregiver_profiles")
    .upsert(
      {
        user_id: user.id,
        specialty: specialty || null,
        license_number: license_number || null,
        languages: Array.isArray(languages) ? languages : [],
        bio: bio || null,
        consultation_fee_aed: consultation_fee_aed ? Number(consultation_fee_aed) : null,
        availability: availability || null,
        updated_at: now,
      },
      { onConflict: "user_id" }
    );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Update profile_complete percentage on profiles table
  const filled = [specialty, license_number, bio, consultation_fee_aed, availability]
    .filter(Boolean).length;
  const pct = Math.round((filled / 5) * 100);
  await supabase
    .from("profiles")
    .update({ profile_complete: pct, updated_at: now })
    .eq("id", user.id);

  return NextResponse.json({ ok: true });
}
