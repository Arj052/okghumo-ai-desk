import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { config } from "@/lib/config";

/**
 * Speech to text (brief 7.5 "Voice"): Sarvam saaras:v4, codemix mode. Q11: transcripts only,
 * the audio is passed through and never stored.
 */

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = /^(audio|video)\/(webm|ogg|mp4|mpeg|wav|x-wav|aac|x-m4a)/;

export async function POST(request: Request) {
  const limited = await rateLimit(request, "stt");
  if (limited) return limited;
  // Sign-in is required everywhere now (no guest chat).
  if (!(await getCurrentUser().catch(() => null))) return NextResponse.json({ error: "sign_in" }, { status: 401 });
  const key = process.env.SARVAM_API_KEY;
  if (!key) return NextResponse.json({ error: "voice_unavailable" }, { status: 503 });

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) return NextResponse.json({ error: "bad_audio" }, { status: 413 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "no_audio" }, { status: 400 });
  if (file.size > MAX_BYTES || (file.type && !TYPES.test(file.type))) return NextResponse.json({ error: "bad_audio" }, { status: 400 });

  const body = new FormData();
  const base = (file.type || "audio/webm").split(";")[0];
  const ext = base.endsWith("mp4") || base.endsWith("m4a") ? "mp4" : base.split("/")[1] || "webm";
  body.append("file", new Blob([file], { type: base }), `speech.${ext}`);
  body.append("model", config.sarvam.sttModel);
  body.append("mode", config.sarvam.sttMode);
  body.append("language_code", "unknown");

  try {
    // One retry: a brief Sarvam hiccup should not cost the customer their recording.
    let res: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      res = await fetch(`${config.sarvam.baseUrl}/speech-to-text`, {
        method: "POST",
        headers: { "api-subscription-key": key },
        body,
        signal: AbortSignal.timeout(config.ai.timeoutMs),
      }).catch(() => null);
      if (res && (res.ok || res.status < 500)) break;
    }
    if (!res) return NextResponse.json({ error: "stt_failed" }, { status: 502 });
    if (!res.ok) return NextResponse.json({ error: "stt_failed" }, { status: 502 });
    const data = (await res.json()) as { transcript?: string; language_code?: string | null };
    const transcript = (data.transcript ?? "").trim();
    if (!transcript) return NextResponse.json({ error: "empty" }, { status: 422 });
    return NextResponse.json({ transcript, language_code: data.language_code ?? null });
  } catch {
    return NextResponse.json({ error: "stt_failed" }, { status: 502 });
  }
}
