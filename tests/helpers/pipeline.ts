import type { ChatModel, ChatRequest, ChatResult, Provider } from "@/lib/ai/llm";
import { runTurn, type TurnDeps } from "@/lib/ai/pipeline";
import type { Extraction } from "@/lib/ai/schema";
import { activities, activityById, DEMO_TODAY, generateSlots } from "@/lib/data/seed";
import { MemoryStore } from "@/lib/tools/store";

/** A scripted model: returns the given extraction for JSON requests and `reply` for compose requests. */
export class MockModel implements ChatModel {
  extractCalls = 0;
  composeCalls = 0;
  constructor(
    public opts: {
      extraction?: Extraction | string | (() => Extraction | string);
      reply?: string | ((req: ChatRequest) => string);
      fail?: boolean;
      provider?: Provider;
    } = {},
  ) {}
  get provider() {
    return this.opts.provider ?? "gemini";
  }
  async complete(req: ChatRequest): Promise<ChatResult> {
    if (this.opts.fail) throw new Error("provider down");
    if (req.json) {
      this.extractCalls++;
      const e = typeof this.opts.extraction === "function" ? this.opts.extraction() : this.opts.extraction;
      return { text: typeof e === "string" ? e : JSON.stringify(e), provider: this.provider, latencyMs: 1, tokens: 10 };
    }
    this.composeCalls++;
    const reply = typeof this.opts.reply === "function" ? this.opts.reply(req) : (this.opts.reply ?? "Here is what I found. The operator will confirm anything else.");
    return { text: reply, provider: this.provider, latencyMs: 1, tokens: 10 };
  }
}

export function newConversation(operatorId: string, opts: { memory?: Record<string, unknown>; streak?: number } = {}) {
  const store = new MemoryStore({
    slots: generateSlots(),
    conversations: [{ id: "conv_1", customer_id: "cust_test", operator_id: operatorId, channel: "text", out_of_scope_streak: opts.streak ?? 0 }],
  });
  if (opts.memory) store.memory.set(`cust_test|${operatorId}`, structuredClone(opts.memory));
  return store;
}

export function operatorFor(activityId: string | null) {
  return activityId ? activityById(activityId)!.operator_id : "op_ganga";
}

export function deps(store: MemoryStore, model: ChatModel | null): TurnDeps {
  return { store, model, activities, today: DEMO_TODAY };
}

export function turn(store: MemoryStore, model: ChatModel | null, text: string) {
  return runTurn(deps(store, model), { conversation_id: "conv_1", text, channel: "text" });
}
