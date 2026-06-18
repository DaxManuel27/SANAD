import { redirect } from "next/navigation";

// /signin is a legacy route — keep it working by forwarding to /login.
export default function SignInRedirect() {
  redirect("/login");
}
