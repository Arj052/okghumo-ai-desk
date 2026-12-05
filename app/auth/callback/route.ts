import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureCustomerForProfile, linkGuestToProfile } from "@/lib/guest";
import { requestOrigin, safeNext } from "@/lib/safe-next";

/** Google sends the user back here. Exchange the code, then pick a role if none is set yet. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = requestOrigin(request);
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");

  if (!code) return NextResponse.redirect(`${origin}/login?error=callback`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(`${origin}/login?error=callback`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, operator_id, display_name")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile?.role) {
    return NextResponse.redirect(`${origin}/welcome?next=${encodeURIComponent(next)}`);
  }

  if (profile.role === "customer" || profile.role === "agency") {
    // Q9: signing in saves the guest's chat history.
    try {
      await ensureCustomerForProfile(data.user.id, profile.display_name);
      await linkGuestToProfile(data.user.id);
    } catch {
      // Sign-in still works; history linking is retried the next time they pick a role.
    }
  }

  if (profile.role === "operator" && profile.operator_id) {
    return NextResponse.redirect(`${origin}${next.startsWith("/operator") ? next : "/operator"}`);
  }
  // Each role opens its own desk unless the user was heading somewhere specific.
  const home = profile.role === "agency" ? "/agency" : "/customer";
  const target = next === "/" || next === "/chat" || next.startsWith("/operator") ? home : next;
  return NextResponse.redirect(`${origin}${target}`);
}
