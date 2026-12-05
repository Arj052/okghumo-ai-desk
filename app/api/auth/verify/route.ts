import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rateLimit";
import { checkCode, normalise, signInVerified } from "@/lib/signin";

/** Step 2: check the code, then sign the person in (creating their account the first time). */
const Body = z.object({ channel: z.enum(["email", "phone"]), identifier: z.string().min(3).max(254), code: z.string().regex(/^\d{4}$/) });

export async function POST(request: Request) {
  const limited = await rateLimit(request, "login");
  if (limited) return limited;
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const { channel, code } = parsed.data;
  const id = normalise(channel, parsed.data.identifier);
  if (!id) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  try {
    const result = await checkCode(channel, id, code);
    if (result !== "ok") return NextResponse.json({ error: result }, { status: 400 });
    await signInVerified(channel, id);
    return NextResponse.json({ ok: true, next: "/" });
  } catch (err) {
    console.error("[auth] verify failed", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
