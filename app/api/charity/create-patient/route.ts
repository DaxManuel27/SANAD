export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Verify caller is a charity
    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!callerProfile || callerProfile.role !== "charity") {
      return NextResponse.json({ error: "Only charity organizations can register patients" }, { status: 403 });
    }

    const { fullName, email, phone, charityId } = await req.json();

    if (!fullName?.trim() || !email?.trim()) {
      return NextResponse.json({ error: "Name and email are required" }, { status: 400 });
    }

    // Use admin client to create the user account
    const adminSupabase = createAdminClient();

    // Create auth user with a temporary password (they'll set their own via email)
    const { data: newUser, error: createError } = await adminSupabase.auth.admin.createUser({
      email: email.trim(),
      email_confirm: false,
      user_metadata: {
        full_name: fullName.trim(),
        phone: phone?.trim() || null,
        role: "patient",
      },
    });

    if (createError) {
      if (createError.message?.includes("already")) {
        return NextResponse.json({ error: "A user with this email already exists" }, { status: 409 });
      }
      throw createError;
    }

    // Update the profile to link to the charity and set the role
    await adminSupabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        phone: phone?.trim() || null,
        role: "patient",
        registered_by_charity_id: charityId || user.id,
      })
      .eq("id", newUser.user.id);

    // Send invite email so patient can set their password
    await adminSupabase.auth.admin.inviteUserByEmail(email.trim(), {
      data: {
        full_name: fullName.trim(),
        role: "patient",
      },
    });

    return NextResponse.json({ success: true, userId: newUser.user.id });
  } catch (err: any) {
    console.error("Error creating patient:", err);
    return NextResponse.json({ error: err.message || "Failed to create patient" }, { status: 500 });
  }
}
