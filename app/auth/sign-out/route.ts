import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requestOrigin } from "@/lib/safe-next";

/** POST only, so a link or image on another site cannot sign someone out. */
export async function POST(request: Request) {
  const supabase = await createClient();
  // Local scope: signing out here must not end the same account on other devices (shared demo accounts).
  await supabase.auth.signOut({ scope: "local" });
  return NextResponse.redirect(`${requestOrigin(request)}/`, 303);
}
