import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { config } from "@/lib/config";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Email and phone sign-in with one-time codes, on top of Supabase Auth.
 * - Codes are 4 random digits, stored only as a salted hash, valid 5 minutes, 5 tries.
 * - Phone users get an internal, undeliverable auth email (p<digits>@phone.okghumo.invalid) so
 *   Supabase can hold their session and password. Their real number lives in profiles.phone.
 * - Every way a person signs in is a separate login_methods row (google / email / phone).
 * - Passwords are set through Supabase Auth, which stores only a bcrypt hash.
 */

export type Channel = "email" | "phone";

export const EmailId = z.string().trim().toLowerCase().email().max(254);
/** Any 10 digits (demo: test numbers like 1234567890 allowed) as +91, or a full international number. Returns +<digits>. */
export const PhoneId = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .transform((v) => (/^\d{10}$/.test(v) ? `+91${v}` : v.startsWith("00") ? `+${v.slice(2)}` : v))
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, "Invalid phone number"));

export function normalise(channel: Channel, raw: string): string | null {
  const r = (channel === "email" ? EmailId : PhoneId).safeParse(raw);
  return r.success ? r.data : null;
}

export const phoneAuthEmail = (phone: string) => `p${phone.replace(/\D/g, "")}@phone.okghumo.invalid`;
const authEmail = (channel: Channel, id: string) => (channel === "email" ? id : phoneAuthEmail(id));

function hashCode(channel: Channel, id: string, code: string) {
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "okghumo";
  return createHash("sha256").update(`${salt}:${channel}:${id}:${code}`).digest("hex");
}

/** Creates a code. Returns it only so the demo can show it; never logged. */
export async function issueCode(channel: Channel, id: string): Promise<{ ok: true; code: string } | { ok: false; error: "too_many" }> {
  const db = createAdminClient();
  // Per-number cap: 3 codes per 10 minutes (with 5 tries each, a 4-digit code can't be brute-forced).
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const { count } = await db.from("otp_codes").select("id", { count: "exact", head: true }).eq("channel", channel).eq("identifier", id).gte("created_at", since);
  if ((count ?? 0) >= 3) return { ok: false, error: "too_many" };
  const code = String(randomInt(0, 10_000)).padStart(4, "0");
  const { error } = await db.from("otp_codes").insert({
    channel,
    identifier: id,
    code_hash: hashCode(channel, id, code),
    expires_at: new Date(Date.now() + config.auth.otpTtlSeconds * 1000).toISOString(),
  });
  if (error) throw new Error("otp_insert");
  return { ok: true, code };
}

export async function checkCode(channel: Channel, id: string, code: string): Promise<"ok" | "wrong" | "expired"> {
  const db = createAdminClient();
  const { data } = await db
    .from("otp_codes")
    .select("id, code_hash, attempts, expires_at")
    .eq("channel", channel)
    .eq("identifier", id)
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data || new Date(data.expires_at as string).getTime() < Date.now() || (data.attempts as number) >= config.auth.otpMaxAttempts) return "expired";
  const a = Buffer.from(hashCode(channel, id, code));
  const b = Buffer.from(data.code_hash as string);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await db.from("otp_codes").update({ attempts: (data.attempts as number) + 1 }).eq("id", data.id);
    return "wrong";
  }
  await db.from("otp_codes").update({ consumed_at: new Date().toISOString() }).eq("id", data.id);
  return "ok";
}

/** After a correct code: find or create the Supabase user, record the method, set the session cookie. */
export async function signInVerified(channel: Channel, id: string): Promise<string> {
  const admin = createAdminClient();
  const email = authEmail(channel, id);
  const { error: createError } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { signup_method: channel } });
  if (createError && !/already|registered|exists/i.test(createError.message)) throw new Error("create_user");

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError || !link.properties?.hashed_token || !link.user) throw new Error("link");
  const userId = link.user.id;

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
  if (error) throw new Error("session");

  await recordMethod(userId, channel, id);
  if (channel === "phone") await admin.from("profiles").update({ phone: id }).eq("id", userId).is("phone", null);
  return userId;
}

export async function recordMethod(profileId: string, method: "google" | Channel, identifier: string) {
  const now = new Date().toISOString();
  await createAdminClient()
    .from("login_methods")
    .upsert({ profile_id: profileId, method, identifier: identifier.toLowerCase(), last_used_at: now }, { onConflict: "method,identifier" });
}

/**
 * Security: while codes are shown on screen (no SMS or email sender yet), showing one for an
 * account that already has a password would let anyone sign in as that person. Those accounts
 * must use their password.
 */
export async function hasPasswordAccount(channel: Channel, id: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin.from("login_methods").select("profile_id").eq("method", channel).eq("identifier", id.toLowerCase()).maybeSingle();
  if (!data) return false;
  const { data: p } = await admin.from("profiles").select("password_set").eq("id", data.profile_id).maybeSingle();
  return p?.password_set === true;
}

/** Next-time sign-in with email or phone plus the password set during onboarding. */
export async function passwordSignIn(channel: Channel, id: string, password: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: authEmail(channel, id), password });
  if (error || !data.user) return false;
  await recordMethod(data.user.id, channel, id);
  return true;
}
