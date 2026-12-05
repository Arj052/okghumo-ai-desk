import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureCustomerForProfile, linkGuestToProfile } from "@/lib/guest";
import { requestOrigin, safeNext } from "@/lib/safe-next";
import { recordMethod } from "@/lib/signin";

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

  // Record Google as its own sign-in method.
  if (data.user.email) await recordMethod(data.user.id, "google", data.user.email).catch(() => undefined);

  const { data: profile } = await supabase.from("profiles").select("role, display_name").eq("id", data.user.id).maybeSingle();
  if (profile?.role === "customer" || profile?.role === "agency") {
    // Q9: signing in saves the guest's chat history.
    try {
      await ensureCustomerForProfile(data.user.id, profile.display_name);
      await linkGuestToProfile(data.user.id);
    } catch {
      // Sign-in still works; history linking is retried the next time they pick a role.
    }
  }
  // The proxy sends new users through account setup, and everyone else to their desk.
  return NextResponse.redirect(`${origin}${next}`);
}
