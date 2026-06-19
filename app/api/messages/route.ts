import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseClient, SupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/libs/supabase/server";
import { encryptMessage, decryptContentField } from "@/libs/encryption";

/**
 * Server gateway for chat / notification messages.
 *
 * Because `messages.content` is encrypted at rest with a server-only key
 * (libs/encryption.ts), browsers and the mobile app cannot read or write it
 * directly. They go through this route, which encrypts on write and decrypts
 * on read. RLS is preserved: requests are executed as the authenticated user
 * (cookie session for web, Bearer access token for mobile) — never the
 * service role.
 */

const INSERTABLE_FIELDS = [
  "user_id",
  "from_name",
  "subject",
  "content",
  "attachment_urls",
  "message_type",
  "is_urgent",
  "is_read",
  "related_case_id",
  "case_id",
  "thread_id",
  "channel",
] as const;

const SELECT_COLUMNS =
  "id, content, from_name, from_user_id, user_id, subject, attachment_urls, message_type, is_urgent, is_read, related_case_id, case_id, thread_id, created_at";

async function resolveClient(
  req: NextRequest
): Promise<{ supabase: SupabaseClient; userId: string } | null> {
  const authHeader = req.headers.get("authorization");

  // Mobile / API clients: Bearer access token.
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false, autoRefreshToken: false },
      }
    );
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return null;
    return { supabase, userId: data.user.id };
  }

  // Web: cookie session.
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return { supabase: supabase as unknown as SupabaseClient, userId: user.id };
}

export async function POST(req: NextRequest) {
  const ctx = await resolveClient(req);
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: Record<string, any>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const row: Record<string, any> = {};
  for (const field of INSERTABLE_FIELDS) {
    if (body[field] !== undefined) row[field] = body[field];
  }
  // The sender identity is taken from the authenticated session, never the
  // client payload.
  row.from_user_id = ctx.userId;
  // Encrypt the body for storage; attachments are already in a private bucket.
  row.content = encryptMessage(typeof row.content === "string" ? row.content : "");

  // Insert only — no select-after-insert. The messages SELECT policy is
  // `user_id = auth.uid()`, so a sender (from_user_id) whose row is addressed to
  // someone else (user_id = recipient, e.g. staff messaging a patient) cannot
  // read the row back. Clients refresh via Realtime + the GET endpoint instead.
  const { error } = await ctx.supabase.from("messages").insert(row);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function GET(req: NextRequest) {
  const ctx = await resolveClient(req);
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const threadId = searchParams.get("threadId");
  const caseId = searchParams.get("caseId");
  const inbox = searchParams.get("inbox");
  const limit = Math.min(Number(searchParams.get("limit")) || 100, 200);

  let query = ctx.supabase.from("messages").select(SELECT_COLUMNS);

  if (threadId) {
    query = query.eq("thread_id", threadId).order("created_at", { ascending: true });
  } else if (caseId) {
    query = query.eq("related_case_id", caseId).order("created_at", { ascending: false });
  } else if (inbox) {
    query = query.eq("user_id", ctx.userId).order("created_at", { ascending: false });
  } else {
    return NextResponse.json(
      { error: "One of threadId, caseId, or inbox is required" },
      { status: 400 }
    );
  }

  const { data, error } = await query.limit(limit);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  decryptContentField((data || []) as any[]);
  return NextResponse.json({ messages: data || [] });
}
