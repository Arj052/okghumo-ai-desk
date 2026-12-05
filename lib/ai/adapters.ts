import "server-only";
import { GoogleGenAI } from "@google/genai";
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

/** Gemini's structured output takes a JSON Schema subset: drop keywords it does not use. */
function forGemini(schema: Record<string, unknown>): Record<string, unknown> {
  const { $schema: _s, ...rest } = schema;
  void _s;
  return rest;
}

export function geminiAdapter(apiKey = process.env.GEMINI_API_KEY): ChatModel | null {
  if (!apiKey) return null;
  const client = new GoogleGenAI({ apiKey });
  return {
    provider: "gemini",
    async complete(req: ChatRequest): Promise<ChatResult> {
      const started = Date.now();
      try {
        const res = await client.interactions.create(
          {
            model: config.gemini.model,
            system_instruction: req.system,
            input: req.user,
            store: false,
            generation_config: { temperature: req.temperature ?? 0.3, max_output_tokens: req.maxTokens ?? 600 },
            ...(req.json ? { response_format: { type: "text" as const, mime_type: "application/json" as const, schema: forGemini(req.json.schema) } } : {}),
          },
          { signal: AbortSignal.timeout(config.ai.timeoutMs) },
        );
        const text = res.output_text ?? "";
        if (!text) throw new ProviderError("gemini", null, "Empty response");
        return { text, provider: "gemini", latencyMs: Date.now() - started, tokens: res.usage?.total_tokens ?? null };
      } catch (err) {
        if (err instanceof ProviderError) throw err;
        const status = typeof (err as { status?: unknown }).status === "number" ? (err as { status: number }).status : null;
        throw new ProviderError("gemini", status, "Gemini request failed");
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
      let res: Response;
      try {
        res = await fetch(`${config.sarvam.baseUrl}/v1/chat/completions`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            // The docs list both; send both.
            authorization: `Bearer ${apiKey}`,
            "api-subscription-key": apiKey,
          },
          body: JSON.stringify({
            model: config.sarvam.chatModel,
            messages: [
              { role: "system", content: req.system },
              { role: "user", content: req.user },
            ],
            temperature: req.temperature ?? 0.3,
            max_tokens: req.maxTokens ?? 600,
            // Reasoning off: faster, and reasoning tokens would eat max_tokens.
            reasoning_effort: null,
            ...(req.json
              ? { response_format: { type: "json_schema", json_schema: { name: req.json.name, schema: req.json.schema, strict: true } } }
              : {}),
          }),
          signal: AbortSignal.timeout(config.ai.timeoutMs),
        });
      } catch {
        throw new ProviderError("sarvam", null, "Sarvam request failed");
      }
      if (!res.ok) throw new ProviderError("sarvam", res.status, `Sarvam returned ${res.status}`);
      const body = (await res.json()) as {
        choices?: { message?: { content?: string | null }; finish_reason?: string }[];
        usage?: { total_tokens?: number };
      };
      const choice = body.choices?.[0];
      const text = choice?.message?.content ?? "";
      if (!text || choice?.finish_reason === "length") throw new ProviderError("sarvam", res.status, "Empty or cut-off response");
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
