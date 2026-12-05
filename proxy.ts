import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Runs before app routes (brief 7.2):
 * - refreshes the Supabase session cookie once per navigation
 * - /operator/* needs a signed-in operator who has picked their operator
 * - /agency/* needs a signed-in travel agency; /customer/* (not /customer itself) and /welcome need a signed-in user
 * Guests can use /chat without signing in (Q9).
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
  const isOperatorArea = path === "/operator" || path.startsWith("/operator/");
  const isAgencyArea = path === "/agency" || path.startsWith("/agency/");
  const needsSignIn = isOperatorArea || isAgencyArea || path.startsWith("/customer/") || path === "/welcome";
  if (!needsSignIn) return response;

  if (!userId) return redirectKeepingCookies(request, `/login?next=${encodeURIComponent(path)}`, response);

  if (isAgencyArea) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
    if (profile?.role !== "agency") return redirectKeepingCookies(request, `/welcome?next=${encodeURIComponent(path)}`, response);
  }

  if (isOperatorArea) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, operator_id")
      .eq("id", userId)
      .maybeSingle();
    if (profile?.role !== "operator" || !profile.operator_id) {
      return redirectKeepingCookies(request, `/welcome?next=${encodeURIComponent(path)}`, response);
    }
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
  matcher: ["/operator/:path*", "/agency/:path*", "/customer/:path*", "/chat/:path*", "/welcome", "/login", "/api/:path*"],
};
