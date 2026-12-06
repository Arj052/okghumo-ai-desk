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

  // Emoji and symbols are read out oddly or rejected; speak words only.
  const spoken = parsed.data.text.replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, "").replace(/\s+/g, " ").trim();
  if (!spoken) return NextResponse.json({ error: "empty" }, { status: 400 });
  try {
    let res: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      res = await fetch(`${config.sarvam.baseUrl}/text-to-speech`, {
        method: "POST",
        headers: { "content-type": "application/json", "api-subscription-key": key },
        body: JSON.stringify({
          text: spoken,
          language_code: parsed.data.language === "en" ? "en-IN" : "hi-IN",
          model: config.sarvam.ttsModel,
          speaker: config.sarvam.ttsSpeaker,
          // MP3 is a third of the WAV size: the reply starts sooner on mobile data.
          output_audio_codec: "mp3",
        }),
        signal: AbortSignal.timeout(config.ai.timeoutMs),
      }).catch(() => null);
      if (res && (res.ok || res.status < 500)) break;
    }
    if (!res) return NextResponse.json({ error: "tts_failed" }, { status: 502 });
    if (!res.ok) return NextResponse.json({ error: "tts_failed" }, { status: 502 });
    const data = (await res.json()) as { audios?: string[] };
    if (!data.audios?.length) return NextResponse.json({ error: "tts_failed" }, { status: 502 });
    // Separate WAV clips cannot be joined as base64; play the first (bulbul returns one for a short reply).
    return new Response(Buffer.from(data.audios[0], "base64"), { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "tts_failed" }, { status: 502 });
  }
}
