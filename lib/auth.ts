import "server-only";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type Role = "operator" | "customer" | "agency";

export type CurrentUser = {
  id: string;
  email: string | null;
  displayName: string | null;
  role: Role | null;
  operatorId: string | null;
};

/** The signed-in user and their profile, or null. Uses getClaims(), which verifies the token. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  await connection(); // per-request: never part of the prerendered shell (supabase-js reads the clock)
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, operator_id, display_name")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    displayName: profile?.display_name ?? null,
    role: (profile?.role as Role | null) ?? null,
    operatorId: profile?.operator_id ?? null,
  };
}
