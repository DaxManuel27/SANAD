export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { sendNotification } from "@/libs/notify";

// Case-submission confirmation (SANADEE BUPA flowchart: the system sends a
// text message/WhatsApp + email to the patient as soon as a case is logged,
// ahead of the 24hr nurse-contact SLA).
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { caseId } = await req.json();
  if (!caseId) {
    return NextResponse.json({ error: "caseId required" }, { status: 400 });
  }

  // Only the case owner may trigger their own confirmation.
  const { data: caseRow } = await supabase
    .from("cases")
    .select("id, title, user_id")
    .eq("id", caseId)
    .eq("user_id", user.id)
    .single();

  if (!caseRow) {
    return NextResponse.json({ error: "Case not found" }, { status: 404 });
  }

  const result = await sendNotification({
    recipientId: caseRow.user_id,
    subject: `Case received: ${caseRow.title}`,
    content:
      `Thank you for submitting your case "${caseRow.title}" to SANAD. ` +
      `Our team has received it and a SANAD nurse will contact you within 24 hours ` +
      `to gather any additional information. You can track progress anytime from your dashboard.`,
    relatedCaseId: caseRow.id,
    ctaLabel: "Track My Case",
    whatsappKind: "case_submitted",
  });

  return NextResponse.json({ ok: true, result });
}
