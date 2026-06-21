export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";

// Admin triage of the online-support queue (support_tickets, phase14): move a
// ticket through its lifecycle (open → in_progress → closed, or reopen).
const STATUSES = ["open", "in_progress", "closed"] as const;
type Status = (typeof STATUSES)[number];

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (callerProfile?.role !== "admin") {
    return NextResponse.json({ error: "Admin only" }, { status: 403 });
  }

  const { ticketId, status } = await req.json();
  if (!ticketId || !STATUSES.includes(status as Status)) {
    return NextResponse.json(
      { error: "ticketId and a valid status ('open' | 'in_progress' | 'closed') are required" },
      { status: 400 }
    );
  }

  const { error } = await createAdminClient()
    .from("support_tickets")
    .update({ status })
    .eq("id", ticketId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
