import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requestOrigin, safeNext } from "@/lib/safe-next";

/**
 * Starts Google sign-in (PKCE). The code verifier is stored in a cookie by the server client,
 * so the redirect must be sent from here with those cookies.
 */
export async function GET(request: Request) {
  const origin = requestOrigin(request);
  const next = safeNext(new URL(request.url).searchParams.get("next"));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });

  if (error || !data.url) {
    return NextResponse.redirect(`${origin}/login?error=start&next=${encodeURIComponent(next)}`, 303);
  }
  return NextResponse.redirect(data.url, 303);
}
