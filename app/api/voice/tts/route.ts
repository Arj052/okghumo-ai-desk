import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { z } from "zod";
import { config } from "@/lib/config";

/** Text to speech on demand only (Q10: "Play reply"). Sarvam bulbul:v3. */

const Body = z.object({ text: z.string().trim().min(1).max(config.sarvam.ttsMaxChars), language: z.enum(["en", "hi", "hinglish"]) });

export async function POST(request: Request) {
  const limited = await rateLimit(request, "tts");
  if (limited) return limited;
  // Sign-in is required everywhere now (no guest chat).
  if (!(await getCurrentUser().catch(() => null))) return NextResponse.json({ error: "sign_in" }, { status: 401 });
  const key = process.env.SARVAM_API_KEY;
  if (!key) return NextResponse.json({ error: "voice_unavailable" }, { status: 503 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  try {
    const res = await fetch(`${config.sarvam.baseUrl}/text-to-speech`, {
      method: "POST",
      headers: { "content-type": "application/json", "api-subscription-key": key },
      body: JSON.stringify({
        text: parsed.data.text,
        language_code: parsed.data.language === "en" ? "en-IN" : "hi-IN",
        model: config.sarvam.ttsModel,
        speaker: config.sarvam.ttsSpeaker,
      }),
      signal: AbortSignal.timeout(config.ai.timeoutMs),
    });
    if (!res.ok) return NextResponse.json({ error: "tts_failed" }, { status: 502 });
    const data = (await res.json()) as { audios?: string[] };
    if (!data.audios?.length) return NextResponse.json({ error: "tts_failed" }, { status: 502 });
    return new Response(Buffer.from(data.audios.join(""), "base64"), { headers: { "content-type": "audio/wav", "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "tts_failed" }, { status: 502 });
  }
}
