import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Runs before app routes (brief 7.2):
 * - refreshes the Supabase session cookie once per navigation
 * - every page needs a signed-in user (Google, email or phone); signed-out visitors go to /login
 * - then account setup is forced: name + role (/welcome), then a password (/welcome/password)
 * - two desks: /customer (customers and travel agencies) and /operator (operators and owners); /agency redirects to /customer
 * API routes check access themselves.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response; // instrumentation.ts reports the missing variable

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet, headers) {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
        for (const [h, v] of Object.entries(headers ?? {})) response.headers.set(h, v);
      },
    },
  });

  // Nothing may run between creating the client and getClaims(): it refreshes the session.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  const path = request.nextUrl.pathname;
  // APIs and the auth flow check access themselves.
  if (path.startsWith("/api/") || path.startsWith("/auth/")) return response;

  // Everyone must sign in first (Google, email or phone).
  if (!userId) {
    if (path === "/login") return response;
    const next = path === "/" ? "" : `?next=${encodeURIComponent(path)}`;
    return redirectKeepingCookies(request, `/login${next}`, response);
  }

  // Then finish the account: name and role, then a password.
  const { data: profile } = await supabase.from("profiles").select("role, operator_id, display_name, password_set").eq("id", userId).maybeSingle();
  const hasAccount = Boolean(profile?.role && profile.display_name && (profile.role !== "operator" || profile.operator_id));
  if (!hasAccount) return path === "/welcome" ? response : redirectKeepingCookies(request, "/welcome", response);
  if (!profile!.password_set) return path === "/welcome/password" ? response : redirectKeepingCookies(request, "/welcome/password", response);

  // Each role has its own desk.
  const role = profile!.role as "operator" | "agency" | "customer";
  const desk = role === "operator" ? "/operator" : "/customer";
  const isOperatorArea = path === "/operator" || path.startsWith("/operator/");
  const isAgencyArea = path === "/agency" || path.startsWith("/agency/");
  const isCustomerDesk = path === "/customer";
  // "Switch role" from the header reopens the role picker for an existing account.
  if (path === "/welcome" && (request.nextUrl.searchParams.has("change") || request.nextUrl.searchParams.has("error"))) return response;
  if (path === "/" || path === "/login" || path.startsWith("/welcome")) return redirectKeepingCookies(request, desk, response);
  if ((isOperatorArea && role !== "operator") || isAgencyArea || (isCustomerDesk && role === "operator")) {
    return redirectKeepingCookies(request, desk, response);
  }
  return response;
}

/** A redirect that still carries any refreshed session cookies and no-cache headers. */
function redirectKeepingCookies(request: NextRequest, to: string, from: NextResponse) {
  const redirect = NextResponse.redirect(new URL(to, request.url));
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  for (const h of ["cache-control", "expires", "pragma"]) {
    const v = from.headers.get(h);
    if (v) redirect.headers.set(h, v);
  }
  return redirect;
}

export const config = {
  // Every page; skip static files and images.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|avif|mp4|webm|ico|txt|xml|woff2?)$).*)"],
};
