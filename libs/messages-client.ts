"use client";

/**
 * Browser helper for reading/writing chat & notification messages through the
 * server message gateway (app/api/messages). Direct supabase access to
 * `messages.content` is avoided so the at-rest encryption key stays server-only.
 * Same-origin fetch sends the auth cookie automatically.
 */

export interface ChatMessageRow {
  id: string;
  content: string;
  from_name: string;
  from_user_id: string;
  user_id?: string | null;
  subject?: string | null;
  attachment_urls: string[];
  message_type: string;
  is_urgent: boolean;
  is_read?: boolean;
  related_case_id?: string | null;
  case_id?: string | null;
  thread_id?: string | null;
  created_at: string;
}

/**
 * Insert a message (content is encrypted server-side). Does not return the row:
 * the messages SELECT policy (`user_id = auth.uid()`) means a sender addressing
 * someone else cannot read it back. Clients refresh via Realtime + fetchMessages.
 */
export async function postMessage(payload: Record<string, any>): Promise<void> {
  const res = await fetch("/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.error || "Failed to send message");
  }
}

/** Fetch messages by thread, case, or the caller's inbox; content is decrypted. */
export async function fetchMessages(params: {
  threadId?: string;
  caseId?: string;
  inbox?: boolean;
  limit?: number;
}): Promise<ChatMessageRow[]> {
  const qs = new URLSearchParams();
  if (params.threadId) qs.set("threadId", params.threadId);
  if (params.caseId) qs.set("caseId", params.caseId);
  if (params.inbox) qs.set("inbox", "1");
  if (params.limit) qs.set("limit", String(params.limit));
  const res = await fetch(`/api/messages?${qs.toString()}`);
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to load messages");
  return (json.messages || []) as ChatMessageRow[];
}
