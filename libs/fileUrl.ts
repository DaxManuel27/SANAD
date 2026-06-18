// Turns a stored Supabase Storage object path into a web URL that resolves to a
// short-lived signed URL via GET /api/files (buckets are private; see
// supabase/storage-setup.sql). Legacy rows that stored a full public URL (from
// before the private-bucket switch) are passed through unchanged.

export type StorageBucket = "documents" | "chat-attachments";

export function fileHref(bucket: StorageBucket, pathOrUrl: string | null | undefined): string {
  if (!pathOrUrl) return "";
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl; // legacy public URL
  return `/api/files?bucket=${bucket}&path=${encodeURIComponent(pathOrUrl)}`;
}
