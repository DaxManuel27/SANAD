import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";
import { sendNotification } from "@/libs/notify";

export const dynamic = "force-dynamic";

// Called by cron or admin to send overdue follow-up notifications
export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const adminSupabase = createAdminClient();

    // Verify caller is admin (or cron secret)
    const authHeader = req.headers.get("authorization");
    const isCron = authHeader === `Bearer ${process.env.CRON_SECRET}`;

    if (!isCron) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
      if (!profile || profile.role !== "admin") {
        return NextResponse.json({ error: "Admin only" }, { status: 403 });
      }
    }

    // Fetch pending follow-ups that are due (scheduled_at <= now)
    const { data: dueFollowUps } = await adminSupabase
      .from("follow_ups")
      .select("*, cases(id, title, user_id)")
      .eq("status", "pending")
      .eq("type", "email")
      .lte("scheduled_at", new Date().toISOString())
      .limit(50);

    if (!dueFollowUps?.length) {
      return NextResponse.json({ sent: 0, message: "No due email follow-ups" });
    }

    let sent = 0;
    for (const fu of dueFollowUps) {
      const patientId = (fu.cases as any)?.user_id;
      const caseId = (fu.cases as any)?.id;
      const caseTitle = (fu.cases as any)?.title || "your case";
      if (!patientId) continue;

      try {
        await sendNotification({
          recipientId: patientId,
          subject: `Follow-up: ${caseTitle}`,
          content:
            `The SANAD team is following up on your case: ${caseTitle}.` +
            (fu.notes ? `\n\n${fu.notes}` : "") +
            `\n\nPlease log in to your SANAD dashboard to view your case status and respond.`,
          relatedCaseId: caseId,
          ctaLabel: "View My Case",
          whatsappKind: "satisfaction",
        });

        // Mark as done
        await adminSupabase
          .from("follow_ups")
          .update({ status: "done", sent_at: new Date().toISOString() })
          .eq("id", fu.id);

        sent++;
      } catch (err) {
        console.error(`Failed to send follow-up ${fu.id}:`, err);
      }
    }

    return NextResponse.json({ sent, total: dueFollowUps.length });
  } catch (err: any) {
    console.error("Follow-up send error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
