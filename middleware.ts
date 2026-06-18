import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Routes that require an authenticated user.
// All other routes are public (marketing site, /login, /register, etc.).
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/account",
  "/settings",
  "/cases",
  "/case-closure",
  "/feedback",
  "/progress",
  "/submit-case",
  "/admin",
  "/case-manager",
  "/nurse",
  "/insurance-portal",
  "/agent",
];

// Routes that authenticated users should be bounced AWAY from
// (no point showing the login screen to a logged-in user).
const AUTH_ONLY_PUBLIC_ROUTES = ["/login", "/register", "/signin"];

const SUPPORTED_LOCALES = ["en", "ar"] as const;

// Build a strict, nonce-based Content-Security-Policy. The Supabase host is
// allowed for REST (https) and Realtime (wss); inline styles are permitted
// because Tailwind/Framer-Motion inject them. `strict-dynamic` lets Next's
// nonce'd bootstrap load its own chunks while blocking any other script.
function buildCsp(nonce: string): string {
  const supabaseHost = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/^https?:\/\//, "");
  const dev = process.env.NODE_ENV === "development";
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:${supabaseHost ? ` https://${supabaseHost}` : ""} https://lh3.googleusercontent.com https://pbs.twimg.com https://images.unsplash.com https://logos-world.net`,
    `font-src 'self' data:`,
    `connect-src 'self'${supabaseHost ? ` https://${supabaseHost} wss://${supabaseHost}` : ""}`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `object-src 'none'`,
    `form-action 'self'`,
  ].join("; ");
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip static assets / Next internals just in case the matcher lets them through.
  const isStaticAsset =
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.match(/\.(svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf)$/);
  if (isStaticAsset) return NextResponse.next();

  // Per-request CSP nonce (edge runtime: use Web Crypto + btoa, not Buffer).
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);

  // Forward the nonce + CSP on the request so Next applies the nonce to its own
  // <script> tags; also enforce the CSP on every response we emit.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  let response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("content-security-policy", csp);

  // Set default locale cookie if absent
  const localeCookie = request.cookies.get("locale")?.value;
  if (!localeCookie || !SUPPORTED_LOCALES.includes(localeCookie as any)) {
    response.cookies.set("locale", "en", { path: "/", maxAge: 60 * 60 * 24 * 365 });
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request: { headers: requestHeaders } });
          response.headers.set("content-security-policy", csp);
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh the session and read the user.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + "/")
  );
  const isAuthOnlyPublic = AUTH_ONLY_PUBLIC_ROUTES.includes(pathname);

  // Logged-out user trying to hit a protected page → send to /login with redirect-back.
  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  // Logged-in user trying to hit /login or /register → send to dashboard.
  if (isAuthOnlyPublic && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.searchParams.delete("redirect");
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Run on everything except Next.js internals + common static assets.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf)$).*)",
  ],
};
