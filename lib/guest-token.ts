import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Signed guest cookie (brief 7.1): guests never talk to Supabase directly. Server routes read
 * this cookie, verify the signature and scope every query by the token inside it.
 *
 * Cookie value: `<token>.<signature>`, signature = HMAC-SHA256(key, token), base64url.
 * Pure functions here so they can be unit tested; next/headers lives in lib/guest.ts.
 */

export const GUEST_COOKIE = "okg_guest";
export const GUEST_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** Derives the signing key from a server secret, with a label so it is never the secret itself. */
export function guestSigningKey(serverSecret: string): Buffer {
  return createHash("sha256").update(`okghumo-guest-cookie-v1:${serverSecret}`).digest();
}

export function newGuestToken(): string {
  return `g_${randomBytes(24).toString("base64url")}`;
}

function sign(token: string, key: Buffer): string {
  return createHmac("sha256", key).update(token).digest("base64url");
}

export function signGuestToken(token: string, key: Buffer): string {
  return `${token}.${sign(token, key)}`;
}

/** The token if the cookie value is well formed and correctly signed, otherwise null. */
export function verifyGuestCookie(value: string | undefined | null, key: Buffer): string | null {
  if (!value || value.length > 200) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return null;
  const token = value.slice(0, dot);
  if (!/^g_[A-Za-z0-9_-]{32}$/.test(token)) return null;
  const given = Buffer.from(value.slice(dot + 1));
  const expected = Buffer.from(sign(token, key));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return token;
}
