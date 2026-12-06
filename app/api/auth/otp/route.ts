import { NextResponse } from "next/server";
import { z } from "zod";
import { config } from "@/lib/config";
import { rateLimit } from "@/lib/rateLimit";
import { hasPasswordAccount, issueCode, normalise } from "@/lib/signin";

/** Step 1 of email / phone sign-in: create a one-time code. */
const Body = z.object({ channel: z.enum(["email", "phone"]), identifier: z.string().min(3).max(254) });

export async function POST(request: Request) {
  const limited = await rateLimit(request, "otp");
  if (limited) return limited;
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const id = normalise(parsed.data.channel, parsed.data.identifier);
  if (!id) return NextResponse.json({ error: parsed.data.channel === "email" ? "bad_email" : "bad_phone" }, { status: 400 });
  try {
    if (config.auth.demoOtp && (await hasPasswordAccount(parsed.data.channel, id))) return NextResponse.json({ error: "use_password" }, { status: 409 });
    const r = await issueCode(parsed.data.channel, id);
    if (!r.ok) return NextResponse.json({ error: "too_many" }, { status: 429 });
    // DEMO (config.auth.demoOtp): no SMS / email sender yet, so the page shows the code.
    return NextResponse.json({ ok: true, identifier: id, demo_code: config.auth.demoOtp ? r.code : undefined });
  } catch {
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
