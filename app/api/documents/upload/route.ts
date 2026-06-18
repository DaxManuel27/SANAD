import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";

const ALLOWED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
];
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const caseId = formData.get("case_id") as string | null;
    const documentType = (formData.get("document_type") as string) || "other";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json({ error: "File exceeds 10 MB limit" }, { status: 400 });
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "File type not allowed" }, { status: 400 });
    }

    // If a case_id is provided, verify it belongs to this user
    if (caseId) {
      const { data: caseRow } = await supabase
        .from("cases")
        .select("id")
        .eq("id", caseId)
        .eq("user_id", user.id)
        .single();

      if (!caseRow) {
        return NextResponse.json({ error: "Case not found" }, { status: 404 });
      }
    }

    // Build a unique storage path
    const ext = file.name.split(".").pop() ?? "bin";
    const storagePath = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

    const arrayBuffer = await file.arrayBuffer();
    const { error: uploadError } = await supabase.storage
      .from("documents")
      .upload(storagePath, arrayBuffer, { contentType: file.type, upsert: false });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return NextResponse.json({ error: "Upload failed" }, { status: 500 });
    }

    // Store the object PATH (not a URL) — the bucket is private and reads go
    // through GET /api/files, which signs a short-lived URL on demand.
    const { data: doc, error: dbError } = await supabase
      .from("documents")
      .insert({
        user_id: user.id,
        case_id: caseId || null,
        file_url: storagePath,
        file_name: file.name,
        file_type: file.type,
        file_size: file.size,
        document_type: documentType,
      })
      .select()
      .single();

    if (dbError) {
      console.error("DB insert error:", dbError);
      return NextResponse.json({ error: "Failed to save document record" }, { status: 500 });
    }

    // Return the stored path; clients build the viewable href via fileHref().
    return NextResponse.json({ id: doc.id, file_url: storagePath });
  } catch (err: any) {
    console.error("Document upload error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
