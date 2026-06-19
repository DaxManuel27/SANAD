export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";
import { sendNotification } from "@/libs/notify";

// Called daily by Vercel Cron or an external scheduler.
// Sends medication refill, lab test, repeat-Rx and satisfaction follow-up
// reminders through the unified notification layer (in-app + email +
// WhatsApp when configured), and marks overdue lab_schedules automatically.
export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const adminSupabase = createAdminClient();

    // Verify cron secret or admin session
    const authHeader = req.headers.get("authorization");
    const isCron = authHeader === `Bearer ${process.env.CRON_SECRET}`;

    if (!isCron) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();
      if (!profile || profile.role !== "admin") {
        return NextResponse.json({ error: "Admin only" }, { status: 403 });
      }
    }

    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const todayStr = now.toISOString().split("T")[0];
    const threeDaysStr = threeDaysFromNow.toISOString().split("T")[0];

    // ── 1. Prescription refill reminders ─────────────────────────────────────
    const { data: duePrescriptions } = await adminSupabase
      .from("prescriptions")
      .select(`
        id, medication, dosage, next_due_at,
        cases!inner(id, title, user_id)
      `)
      .eq("is_active", true)
      .lte("next_due_at", threeDaysFromNow.toISOString())
      .limit(100);

    let prescriptionsSent = 0;
    for (const rx of duePrescriptions || []) {
      const patientId = (rx.cases as any)?.user_id;
      const caseId = (rx.cases as any)?.id;
      const caseTitle = (rx.cases as any)?.title || "your case";
      if (!patientId) continue;

      const dueDate = rx.next_due_at
        ? new Date(rx.next_due_at).toLocaleDateString()
        : "soon";

      try {
        await sendNotification({
          recipientId: patientId,
          subject: `Medication Refill Due: ${rx.medication}`,
          content:
            `Your medication refill is due soon.\n\n` +
            `Medication: ${rx.medication} (${rx.dosage})\nRefill due: ${dueDate}\nCase: ${caseTitle}\n\n` +
            `Please contact your SANAD case manager or log in to your dashboard to arrange your refill.`,
          relatedCaseId: caseId,
          whatsappKind: "repeat_rx",
          whatsappDetail: rx.medication,
        });
        prescriptionsSent++;
      } catch (err) {
        console.error(`Failed to send refill reminder for prescription ${rx.id}:`, err);
      }
    }

    // ── 2. Upcoming lab test reminders ────────────────────────────────────────
    const { data: upcomingLabs } = await adminSupabase
      .from("lab_schedules")
      .select(`
        id, test_type, due_date,
        cases!inner(id, title, user_id)
      `)
      .eq("status", "pending")
      .gte("due_date", todayStr)
      .lte("due_date", threeDaysStr)
      .limit(100);

    let labRemindersSent = 0;
    for (const lab of upcomingLabs || []) {
      const patientId = (lab.cases as any)?.user_id;
      const caseId = (lab.cases as any)?.id;
      const caseTitle = (lab.cases as any)?.title || "your case";
      if (!patientId) continue;

      try {
        await sendNotification({
          recipientId: patientId,
          subject: `Lab Test Due Soon: ${lab.test_type}`,
          content:
            `You have an upcoming lab test scheduled.\n\n` +
            `Test: ${lab.test_type}\nDue date: ${lab.due_date}\nCase: ${caseTitle}\n\n` +
            `Please ensure you attend your scheduled lab test. Contact your SANAD case manager if you need to reschedule.`,
          relatedCaseId: caseId,
          whatsappKind: "lab_due",
          whatsappDetail: lab.test_type,
        });
        labRemindersSent++;
      } catch (err) {
        console.error(`Failed to send lab reminder for lab_schedule ${lab.id}:`, err);
      }
    }

    // ── 3. Mark overdue labs ──────────────────────────────────────────────────
    const { data: overdueRows } = await adminSupabase
      .from("lab_schedules")
      .update({ status: "overdue", updated_at: now.toISOString() })
      .eq("status", "pending")
      .lt("due_date", todayStr)
      .select("id");

    // ── 4. Repeat Prescription reminders (BUPA 60-day cycle) ──────────────────
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const sevenDaysStr = sevenDaysFromNow.toISOString().split("T")[0];

    const { data: repeatDue } = await adminSupabase
      .from("prescriptions")
      .select(`
        id, medication, dosage, next_due_date, repeat_interval_days,
        cases!inner(id, title, user_id, nurse_id)
      `)
      .eq("is_active", true)
      .not("next_due_date", "is", null)
      .lte("next_due_date", sevenDaysStr)
      .limit(100);

    let repeatRxNotified = 0;
    for (const rx of repeatDue || []) {
      const patientId = (rx.cases as any)?.user_id;
      const caseId = (rx.cases as any)?.id;
      const caseTitle = (rx.cases as any)?.title || "your case";
      const dueDate = rx.next_due_date
        ? new Date(rx.next_due_date).toLocaleDateString()
        : "soon";
      if (!patientId) continue;

      try {
        await sendNotification({
          recipientId: patientId,
          subject: `Repeat Prescription Due: ${rx.medication}`,
          content:
            `Your repeat prescription is due for renewal.\n\n` +
            `Medication: ${rx.medication} (${rx.dosage})\nDue date: ${dueDate}\nCase: ${caseTitle}\n\n` +
            `Your SANAD nurse team will arrange your repeat prescription. No action needed from you.`,
          relatedCaseId: caseId,
          whatsappKind: "repeat_rx",
          whatsappDetail: rx.medication,
        });
        repeatRxNotified++;
      } catch (err) {
        console.error(`Failed to send repeat Rx reminder for ${rx.id}:`, err);
      }
    }

    // ── 5. Satisfaction follow-up reminders (E.3) ────────────────────────────
    const { data: satisfactionFollowUps } = await adminSupabase
      .from("follow_ups")
      .select(`
        id, scheduled_at, notes,
        cases!inner(id, title, user_id, assigned_case_manager_id)
      `)
      .eq("type", "satisfaction_check")
      .eq("status", "pending")
      .lte("scheduled_at", new Date(now.getTime() + 25 * 60 * 60 * 1000).toISOString())
      .limit(50);

    let satisfactionRemindersSent = 0;
    for (const fu of satisfactionFollowUps || []) {
      const patientId = (fu.cases as any)?.user_id;
      const caseId = (fu.cases as any)?.id;
      const caseTitle = (fu.cases as any)?.title || "your case";
      if (!patientId) continue;
      try {
        await sendNotification({
          recipientId: patientId,
          subject: `How was your SANAD experience? — ${caseTitle}`,
          content:
            `We'd love to hear how your treatment journey went for "${caseTitle}". ` +
            `Your feedback helps SANAD improve care for everyone in the UAE.`,
          relatedCaseId: caseId,
          ctaLabel: "Leave Feedback",
          whatsappKind: "satisfaction",
        });
        satisfactionRemindersSent++;
      } catch (err) {
        console.error(`Failed to send satisfaction reminder for follow_up ${fu.id}:`, err);
      }
    }

    return NextResponse.json({
      prescriptionRemindersSent: prescriptionsSent,
      labRemindersSent,
      overdueLabsMarked: overdueRows?.length ?? 0,
      repeatRxNotified,
      satisfactionRemindersSent,
    });
  } catch (err: any) {
    console.error("Reminders cron error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
