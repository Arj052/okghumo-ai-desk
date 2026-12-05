import "server-only";
import { cookies } from "next/headers";
import { requireEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  GUEST_COOKIE,
  GUEST_COOKIE_MAX_AGE,
  guestSigningKey,
  newGuestToken,
  signGuestToken,
  verifyGuestCookie,
} from "@/lib/guest-token";

function key() {
  // Signed with a key derived from the service role secret (see DECISIONS.md), so no extra variable is needed.
  return guestSigningKey(requireEnv("SUPABASE_SERVICE_ROLE_KEY").SUPABASE_SERVICE_ROLE_KEY);
}

/** The verified guest token from the cookie, or null. Safe to call anywhere on the server. */
export async function readGuestToken(): Promise<string | null> {
  const store = await cookies();
  return verifyGuestCookie(store.get(GUEST_COOKIE)?.value, key());
}

/**
 * The guest's customer id, creating the guest (row + signed cookie) on first use.
 * Only callable from a Route Handler or Server Action, which may set cookies.
 */
export async function getOrCreateGuestCustomer(): Promise<string> {
  const admin = createAdminClient();
  const existing = await readGuestToken();
  if (existing) {
    const { data } = await admin.from("customers").select("id").eq("guest_token", existing).maybeSingle();
    if (data) return data.id;
  }

  const token = newGuestToken();
  const { data, error } = await admin.from("customers").insert({ guest_token: token }).select("id").single();
  if (error || !data) throw new Error("Could not start a guest chat.");

  const store = await cookies();
  store.set(GUEST_COOKIE, signGuestToken(token, key()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: GUEST_COOKIE_MAX_AGE,
  });
  return data.id;
}

/**
 * Q9: signing in saves the guest's history. Links the guest's customer row to the profile
 * and clears the guest cookie. A guest row already linked to someone else is left alone.
 */
export async function linkGuestToProfile(profileId: string): Promise<void> {
  const token = await readGuestToken();
  if (!token) return;
  const admin = createAdminClient();
  await admin
    .from("customers")
    .update({ profile_id: profileId, guest_token: null })
    .eq("guest_token", token)
    .is("profile_id", null);
  const store = await cookies();
  store.delete(GUEST_COOKIE);
}

/** The signed-in customer's own customer row, created on first use. */
export async function ensureCustomerForProfile(profileId: string, name: string | null): Promise<string> {
  const admin = createAdminClient();
  const { data: rows } = await admin
    .from("customers")
    .select("id")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false })
    .limit(1);
  if (rows?.[0]) return rows[0].id;
  const { data, error } = await admin.from("customers").insert({ profile_id: profileId, name }).select("id").single();
  if (error || !data) throw new Error("Could not set up your customer account.");
  return data.id;
}
