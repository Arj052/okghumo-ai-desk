import "server-only";
import { getCurrentUser } from "@/lib/auth";
import { ensureCustomerForProfile, getOrCreateGuestCustomer, readGuestToken } from "@/lib/guest";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Who is chatting: a signed-in customer's own row, or a guest row behind the signed cookie (Q9).
 * `create` only from Route Handlers / Server Actions, which may set the guest cookie.
 */
export async function currentCustomerId(create: boolean): Promise<string | null> {
  const user = await getCurrentUser().catch(() => null);
  // Agencies chat through the same customer row as their own profile.
  if (user?.role === "customer" || user?.role === "agency") return create ? ensureCustomerForProfile(user.id, user.displayName) : findProfileCustomer(user.id);
  if (create) return getOrCreateGuestCustomer();
  const token = await readGuestToken();
  if (!token) return null;
  const { data } = await createAdminClient().from("customers").select("id").eq("guest_token", token).maybeSingle();
  return data?.id ?? null;
}

async function findProfileCustomer(profileId: string) {
  const { data } = await createAdminClient().from("customers").select("id").eq("profile_id", profileId).order("created_at", { ascending: false }).limit(1);
  return data?.[0]?.id ?? null;
}
