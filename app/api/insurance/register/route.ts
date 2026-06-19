export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/libs/supabase/admin";
import { encryptMessage } from "@/libs/encryption";

export async function POST(req: Request) {
  const body = await req.json();
  const { company_name, email, phone, contact_person, license_number } = body;

  if (!company_name || !email) {
    return NextResponse.json({ error: "Company name and email are required" }, { status: 400 });
  }

  const adminSupabase = createAdminClient();

  // Check if email already exists
  const { data: existing } = await adminSupabase
    .from("profiles")
    .select("id")
    .eq("id", email)
    .limit(1);

  // Create the auth user with insurance_company role
  const { data: authData, error: authError } = await adminSupabase.auth.admin.createUser({
    email,
    password: Math.random().toString(36).slice(-12) + "Aa1!",
    email_confirm: false,
    user_metadata: { full_name: company_name, role: "insurance_company" },
  });

  if (authError) {
    if (authError.message?.includes("already")) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: authError.message }, { status: 500 });
  }

  const userId = authData.user?.id;
  if (!userId) return NextResponse.json({ error: "Failed to create user" }, { status: 500 });

  // Upsert profile. The handle_new_user trigger already created a row with
  // role='patient' (it no longer trusts client metadata), so we must upsert to
  // set the real role via the service-role client.
  await adminSupabase.from("profiles").upsert({
    id: userId,
    full_name: company_name,
    phone: phone || null,
    role: "insurance_company",
    registration_status: "pending_approval",
  });

  // Store additional registration info as a message to admin
  await adminSupabase.from("messages").insert({
    user_id: userId,
    from_name: "Registration System",
    subject: "Insurance company registration pending approval",
    content: encryptMessage(`New insurance company registration:\n\nCompany: ${company_name}\nEmail: ${email}\nPhone: ${phone || "—"}\nContact Person: ${contact_person || "—"}\nLicense: ${license_number || "—"}\n\nPending admin approval.`),
    is_urgent: false,
  });

  return NextResponse.json({ ok: true, userId });
}
