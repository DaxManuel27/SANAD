import { supabase } from "@/lib/supabase";

/**
 * Mobile gateway for chat / notification messages.
 *
 * `messages.content` is encrypted at rest with a server-only key, so when an
 * API base URL is configured the app reads/writes through the Next.js message
 * gateway (which encrypts on write, decrypts on read) using the user's Supabase
 * access token as a Bearer credential.
 *
 * When `EXPO_PUBLIC_API_URL` is NOT set (e.g. local dev before the backend URL
 * is provisioned), it falls back to direct Supabase access. That path only
 * yields readable content while server-side encryption is disabled — which is
 * the case until the key is provisioned ("prep everything but creds").
 */

const API_BASE = (process.env.EXPO_PUBLIC_API_URL || "").replace(/\/$/, "");

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function sendMessage(payload: Record<string, any>): Promise<void> {
  if (API_BASE) {
    const res = await fetch(`${API_BASE}/api/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error || "Failed to send message");
    }
    return;
  }
  const { error } = await supabase.from("messages").insert(payload);
  if (error) throw error;
}

export type MessageQuery = {
  threadId?: string;
  caseId?: string;
  inbox?: boolean;
  limit?: number;
  /** Columns for the direct-Supabase fallback path (ignored by the API). */
  select?: string;
};

export async function listMessages(q: MessageQuery): Promise<any[]> {
  if (API_BASE) {
    const params = new URLSearchParams();
    if (q.threadId) params.set("threadId", q.threadId);
    if (q.caseId) params.set("caseId", q.caseId);
    if (q.inbox) params.set("inbox", "1");
    if (q.limit) params.set("limit", String(q.limit));
    const res = await fetch(`${API_BASE}/api/messages?${params.toString()}`, {
      headers: { ...(await authHeaders()) },
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error || "Failed to load messages");
    }
    const j = await res.json();
    return j.messages || [];
  }

  let query = supabase.from("messages").select(q.select || "*");
  if (q.threadId) {
    query = query.eq("thread_id", q.threadId).order("created_at", { ascending: true });
  } else if (q.caseId) {
    query = query.eq("related_case_id", q.caseId).order("created_at", { ascending: false });
  } else if (q.inbox) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    query = query.eq("user_id", user.id).order("created_at", { ascending: false });
  }
  if (q.limit) query = query.limit(q.limit);
  const { data } = await query;
  return data || [];
}
