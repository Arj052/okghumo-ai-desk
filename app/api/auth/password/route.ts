import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/rateLimit";
import { normalise, passwordSignIn } from "@/lib/signin";

/** Returning users: email or phone plus their password. */
const Body = z.object({ channel: z.enum(["email", "phone"]), identifier: z.string().min(3).max(254), password: z.string().min(1).max(200) });

export async function POST(request: Request) {
  const limited = await rateLimit(request, "login");
  if (limited) return limited;
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const id = normalise(parsed.data.channel, parsed.data.identifier);
  if (!id) return NextResponse.json({ error: "wrong" }, { status: 400 });
  try {
    const ok = await passwordSignIn(parsed.data.channel, id, parsed.data.password);
    // Same answer for "no such account" and "wrong password".
    if (!ok) return NextResponse.json({ error: "wrong" }, { status: 400 });
    return NextResponse.json({ ok: true, next: "/" });
  } catch {
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
