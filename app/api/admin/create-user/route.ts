import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["caregiver", "charity", "admin"] as const;
type AllowedRole = (typeof ALLOWED_ROLES)[number];

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (callerProfile?.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden — admin only" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.fullName || "").trim();
    const phone = String(body.phone || "").trim();
    const role = String(body.role || "") as AllowedRole;

    if (!email || !password || !fullName) {
      return NextResponse.json(
        { error: "Email, password, and full name are required." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }
    if (!ALLOWED_ROLES.includes(role)) {
      return NextResponse.json(
        {
          error: `Role must be one of: ${ALLOWED_ROLES.join(", ")}`,
        },
        { status: 400 }
      );
    }

    let admin;
    try {
      admin = createAdminClient();
    } catch (e: any) {
      return NextResponse.json(
        {
          error:
            "Server is missing SUPABASE_SERVICE_ROLE_KEY. Add it to .env.local to enable admin-created accounts.",
        },
        { status: 503 }
      );
    }

    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          phone,
          role,
        },
      });

    if (createErr || !created.user) {
      return NextResponse.json(
        { error: createErr?.message || "Failed to create user." },
        { status: 400 }
      );
    }

    const newUserId = created.user.id;

    const { error: profileErr } = await admin
      .from("profiles")
      .upsert(
        {
          id: newUserId,
          full_name: fullName,
          phone: phone || null,
          role,
          profile_complete: 30,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    if (profileErr) {
      console.error("[admin/create-user] profile upsert failed:", profileErr);
    }

    return NextResponse.json({
      ok: true,
      user: {
        id: newUserId,
        email,
        role,
        fullName,
      },
    });
  } catch (e: any) {
    console.error("[admin/create-user] unexpected:", e);
    return NextResponse.json(
      { error: e?.message || "Unexpected server error." },
      { status: 500 }
    );
  }
}
