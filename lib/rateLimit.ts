import "server-only";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Per-client rate limits for API routes, stored in Postgres so they hold across serverless
 * instances. The client key is a salted hash of the IP: no raw IP is stored or logged.
 */

export const limits = {
  // Per IP. Generous, because a college or office Wi-Fi puts many real users behind one IP;
  // per-number caps on codes and per-code attempt limits stop brute force on their own.
  chat: { limit: 60, windowSeconds: 60 },
  stt: { limit: 40, windowSeconds: 60 },
  tts: { limit: 60, windowSeconds: 60 },
  otp: { limit: 30, windowSeconds: 600 },
  login: { limit: 40, windowSeconds: 600 },
} as const;

export function clientKey(request: Request): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "okghumo";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

/** Returns a 429 response when over the limit, else null. Fails open if the database is unreachable. */
/** Back on (2026-12-06 security pass). */
const RATE_LIMITS_ON = true;

export async function rateLimit(request: Request, route: keyof typeof limits): Promise<NextResponse | null> {
  if (!RATE_LIMITS_ON) return null;
  const { limit, windowSeconds } = limits[route];
  try {
    const { data, error } = await createAdminClient().rpc("hit_rate_limit", { p_key: `${route}:${clientKey(request)}`, p_limit: limit, p_window_seconds: windowSeconds });
    if (error || data !== false) return null;
  } catch {
    return null;
  }
  return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "retry-after": String(windowSeconds) } });
}
