import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient } from "@/libs/supabase/admin";

// Signed-URL gateway for private Storage buckets. Authenticates the caller,
// authorizes them for the requested object, then 302-redirects to a short-lived
// signed URL. Used as the href/src for documents and chat attachments on web.
// (Mobile signs client-side via supabase.storage.createSignedUrl + RLS.)

const BUCKETS = ["documents", "chat-attachments"] as const;
const STAFF_ROLES = ["admin", "case_manager", "nurse", "caregiver"];
const SIGNED_URL_TTL_SECONDS = 3600;

export async function GET(req: NextRequest) {
  const bucket = req.nextUrl.searchParams.get("bucket") || "";
  const path = req.nextUrl.searchParams.get("path") || "";

  if (!BUCKETS.includes(bucket as (typeof BUCKETS)[number]) || !path || path.includes("..")) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  const isStaff = !!profile && STAFF_ROLES.includes(profile.role);
  const firstSegment = path.split("/")[0];

  let allowed = false;
  if (bucket === "documents") {
    // documents folder = owner's user id
    allowed = isStaff || firstSegment === user.id;
  } else {
    // chat-attachments folder = case id; allow staff or case participants
    if (isStaff) {
      allowed = true;
    } else {
      const { data: caseRow } = await supabase
        .from("cases")
        .select("id")
        .eq("id", firstSegment)
        .or(`user_id.eq.${user.id},assigned_doctor_id.eq.${user.id}`)
        .maybeSingle();
      allowed = !!caseRow;
    }
  }

  if (!allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Service role signs the URL (RLS-independent); authorization is enforced above.
  const admin = createAdminClient();
  const { data, error } = await admin.storage
    .from(bucket)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  return NextResponse.redirect(data.signedUrl);
}
