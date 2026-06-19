import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";
import { encryptMessage } from "@/libs/encryption";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!callerProfile || callerProfile.role !== "insurance_company") {
      return NextResponse.json({ error: "Only insurance companies can link members" }, { status: 403 });
    }

    const { email, fullName, phone, policyNumber, annualFeeUsd, startDate, endDate } = await req.json();

    if (!email?.trim()) {
      return NextResponse.json({ error: "Member email is required" }, { status: 400 });
    }

    const adminSupabase = createAdminClient();

    // Try to find existing user first
    let patientId: string;

    const { data: existingProfile } = await adminSupabase
      .from("profiles")
      .select("id")
      .eq("email", email.trim())
      .maybeSingle();

    if (existingProfile) {
      patientId = existingProfile.id;
      // Link to this insurance company
      await adminSupabase
        .from("profiles")
        .update({ insurance_company_id: user.id })
        .eq("id", patientId);
    } else {
      // Create new patient account
      const { data: newUser, error: createError } = await adminSupabase.auth.admin.createUser({
        email: email.trim(),
        email_confirm: false,
        user_metadata: {
          full_name: fullName?.trim() || null,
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

      patientId = newUser.user.id;

      await adminSupabase
        .from("profiles")
        .update({
          full_name: fullName?.trim() || null,
          phone: phone?.trim() || null,
          role: "patient",
          insurance_company_id: user.id,
        })
        .eq("id", patientId);

      // Send invite so patient can set their password
      await adminSupabase.auth.admin.inviteUserByEmail(email.trim(), {
        data: { full_name: fullName?.trim() || null, role: "patient" },
      });
    }

    // Upsert the insurance agreement
    const { error: agreementError } = await adminSupabase
      .from("insurance_agreements")
      .upsert(
        {
          insurance_company_id: user.id,
          patient_id: patientId,
          policy_number: policyNumber?.trim() || null,
          annual_fee_usd: annualFeeUsd ? parseFloat(annualFeeUsd) : null,
          service_fee_pct: 20.0,
          status: "active",
          start_date: startDate || null,
          end_date: endDate || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "insurance_company_id,patient_id" }
      );

    if (agreementError) throw agreementError;

    // Notify the patient
    await adminSupabase.from("messages").insert({
      user_id: patientId,
      from_user_id: user.id,
      from_name: "SANAD Team",
      subject: "You have been enrolled in an insurance plan",
      content: encryptMessage(`Your insurance provider has enrolled you on the SANAD platform${policyNumber ? ` (Policy: ${policyNumber})` : ""}. You can now submit cases and track your healthcare journey through your SANAD dashboard.`),
      is_urgent: false,
    });

    return NextResponse.json({ success: true, patientId });
  } catch (err: any) {
    console.error("Error linking insurance member:", err);
    return NextResponse.json({ error: err.message || "Failed to link member" }, { status: 500 });
  }
}
