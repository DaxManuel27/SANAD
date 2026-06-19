export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";

// Online-support form (TVCD "Online support"). Submissions are persisted to the
// support_tickets table (admin-readable via RLS) rather than emailed. The insert
// uses the service-role client so an unauthenticated visitor can file a ticket
// without a public INSERT policy (no anon writes — matches security hardening).
export async function POST(req: Request) {
  const { name, email, message } = await req.json();
  if (!name || !email || !message) {
    return NextResponse.json({ error: "name, email, and message are required" }, { status: 400 });
  }

  // Associate the ticket with the signed-in user when there is one (optional).
  let relatedUserId: string | null = null;
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    relatedUserId = user?.id ?? null;
  } catch {
    // Visitor may be unauthenticated — that's fine.
  }

  const { error } = await createAdminClient().from("support_tickets").insert({
    name,
    email,
    message,
    related_user_id: relatedUserId,
  });

  if (error) {
    console.error("Failed to save support ticket:", error.message);
    return NextResponse.json({ error: "Failed to submit support request" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
