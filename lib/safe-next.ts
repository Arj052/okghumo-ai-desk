/**
 * Where to send someone after sign-in. Only same-site paths are allowed, so a crafted
 * link cannot bounce a user to another website ("open redirect").
 */
export function safeNext(value: string | null | undefined, fallback = "/chat"): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(value)) return fallback;
  return value;
}

/** The public origin of this request, honouring the host Vercel's proxy forwards. */
export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  if (process.env.NODE_ENV === "development") return url.origin;
  const forwardedHost = request.headers.get("x-forwarded-host");
  return forwardedHost ? `https://${forwardedHost}` : url.origin;
}
