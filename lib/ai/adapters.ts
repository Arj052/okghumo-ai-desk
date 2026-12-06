import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { config } from "@/lib/config";
import type { ChatModel, ChatRequest, ChatResult, Provider } from "./llm";
import { withFallback } from "./llm";

/**
 * geminiAdapter (typed path) and sarvamAdapter (voice path), brief 7.5.
 * Keys come from the server environment only and are never logged or sent to the browser.
 */

export class ProviderError extends Error {
  constructor(
    public provider: Provider,
    public status: number | null,
    message: string,
  ) {
    super(message);
  }
}

/** After a Gemini failure, skip it for a minute so customers aren't kept waiting on every turn. */
let geminiDownUntil = 0;
const GEMINI_TIMEOUT_MS = 8_000;

export function geminiAdapter(apiKey = process.env.GEMINI_API_KEY): ChatModel | null {
  if (!apiKey) return null;
  const client = new GoogleGenAI({ apiKey });
  return {
    provider: "gemini",
    async complete(req: ChatRequest): Promise<ChatResult> {
      const started = Date.now();
      if (Date.now() < geminiDownUntil) throw new ProviderError("gemini", null, "Gemini skipped after a recent failure");
      try {
        // Standard generateContent: the Interactions endpoint hung in production (timeouts on every call).
        const res = await client.models.generateContent({
          model: config.gemini.model,
          contents: req.json ? `${req.user}\n\nReturn one JSON object matching this JSON Schema, no other text:\n${JSON.stringify(req.json.schema)}` : req.user,
          config: {
            systemInstruction: req.system,
            temperature: req.temperature ?? 0.3,
            maxOutputTokens: Math.max(req.maxTokens ?? 600, 3000),
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
            ...(req.json ? { responseMimeType: "application/json" } : {}),
          },
        });
        const text = res.text ?? "";
        if (!text) throw new ProviderError("gemini", null, "Empty response");
        return { text, provider: "gemini", latencyMs: Date.now() - started, tokens: res.usageMetadata?.totalTokenCount ?? null };
      } catch (err) {
        geminiDownUntil = Date.now() + 60_000;
        if (err instanceof ProviderError) throw err;
        const status = typeof (err as { status?: unknown }).status === "number" ? (err as { status: number }).status : null;
        throw new ProviderError("gemini", status, `Gemini request failed: ${String((err as Error)?.message ?? "").slice(0, 120)} ${String((err as { body?: unknown }).body ?? "").slice(0, 400)}`);
      }
    },
  };
}

export function sarvamAdapter(apiKey = process.env.SARVAM_API_KEY): ChatModel | null {
  if (!apiKey) return null;
  return {
    provider: "sarvam",
    async complete(req: ChatRequest): Promise<ChatResult> {
      const started = Date.now();
      let res: Response | null = null;
      // Busy (429) or a server hiccup: wait briefly and try again, so a burst of users never sees an error.
      for (let attempt = 0; attempt < 4; attempt++) {
        if (attempt) await new Promise((r) => setTimeout(r, 700 * 2 ** (attempt - 1) + Math.random() * 300));
        res = await fetch(`${config.sarvam.baseUrl}/v1/chat/completions`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            // The docs list both; send both.
            authorization: `Bearer ${apiKey}`,
            "api-subscription-key": apiKey,
          },
          body: JSON.stringify({
            model: req.json ? config.sarvam.chatModel : config.sarvam.composeModel,
            messages: [
              { role: "system", content: req.system },
              { role: "user", content: req.json ? `${req.user}\n\nReturn one JSON object matching this JSON Schema, no other text:\n${JSON.stringify(req.json.schema)}` : req.user },
            ],
            temperature: req.temperature ?? 0.3,
            max_tokens: Math.max(req.maxTokens ?? 600, 3000),
            // sarvam-105b-conversations never reasons; sarvam-105b accepts only low | medium | high.
            ...(req.json && config.sarvam.chatModel === "sarvam-105b" ? { reasoning_effort: config.sarvam.reasoningEffort } : {}),
            ...(req.json
              ? // Strict json_schema made the model loop to max_tokens live; JSON mode plus the schema
                // in the prompt works, and parseExtraction validates every field anyway.
                { response_format: { type: "json_object" } }
              : {}),
          }),
          signal: AbortSignal.timeout(config.ai.timeoutMs),
        }).catch(() => null);
        if (res && res.status !== 429 && res.status < 500) break;
      }
      if (!res) throw new ProviderError("sarvam", null, "Sarvam request failed");
      if (!res.ok) throw new ProviderError("sarvam", res.status, `Sarvam returned ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
      const body = (await res.json()) as {
        choices?: { message?: { content?: string | null }; finish_reason?: string }[];
        usage?: { total_tokens?: number };
      };
      const choice = body.choices?.[0];
      const text = choice?.message?.content ?? "";
      if (!text || choice?.finish_reason === "length") throw new ProviderError("sarvam", res.status, `Empty or cut-off response (finish_reason ${choice?.finish_reason ?? "none"}, tokens ${body.usage?.total_tokens ?? "?"})`);
      return { text, provider: "sarvam", latencyMs: Date.now() - started, tokens: body.usage?.total_tokens ?? null };
    },
  };
}

/** The model for a channel: text → Gemini then Sarvam, voice → Sarvam then Gemini (config.ai). */
export function modelFor(channel: "text" | "voice", onFallback?: (err: unknown) => void): ChatModel | null {
  const gemini = geminiAdapter();
  const sarvam = sarvamAdapter();
  const want = channel === "voice" ? config.ai.voiceProvider : config.ai.textProvider;
  const [first, second] = want === "gemini" ? [gemini, sarvam] : [sarvam, gemini];
  const primary = first ?? second;
  if (!primary) return null;
  return withFallback(primary, first ? second : null, onFallback);
}
