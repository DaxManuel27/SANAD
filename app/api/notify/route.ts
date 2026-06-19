export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { sendNotification } from "@/libs/notify";

// Notification fan-out for client components (libs/notify is server-only).
// Restricted to staff roles; patients/partners never send through this.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();

  if (!profile || !["admin", "case_manager", "nurse"].includes(profile.role)) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  const body = await req.json();
  if (!body.recipientId || !body.subject || !body.content) {
    return NextResponse.json(
      { error: "recipientId, subject and content are required" },
      { status: 400 }
    );
  }

  const result = await sendNotification({
    recipientId: body.recipientId,
    subject: body.subject,
    content: body.content,
    emailHtml: body.emailHtml,
    relatedCaseId: body.relatedCaseId,
    isUrgent: body.isUrgent,
    fromName: body.fromName || profile.full_name || "SANAD Care Team",
    fromUserId: user.id,
    ctaLabel: body.ctaLabel,
    ctaUrl: body.ctaUrl,
    channels: body.channels,
    whatsappKind: body.whatsappKind,
    whatsappDetail: body.whatsappDetail,
  });

  return NextResponse.json({ ok: true, result });
}
