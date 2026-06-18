export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { Resend } from "resend";

export async function POST(req: Request) {
  const { name, email, message } = await req.json();
  if (!name || !email || !message) {
    return NextResponse.json({ error: "name, email, and message are required" }, { status: 400 });
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: "SANAD Support <noreply@sanad.health>",
      to: "support@sanad.health",
      replyTo: email,
      subject: `Support request from ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
    });
  } catch {
    // Non-fatal — log and continue
    console.error("Failed to send support email");
  }

  return NextResponse.json({ ok: true });
}
