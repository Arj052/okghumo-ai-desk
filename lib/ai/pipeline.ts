import { config } from "@/lib/config";
import { t, type TemplateKey } from "@/lib/i18n";
import { updateMemory } from "@/lib/tools/memory";
import type { Store, TicketRow } from "@/lib/tools/store";
import { createOrUpdateTicket, requestHold } from "@/lib/tools/tickets";
import type { Activity } from "@/lib/tools/types";
import { composeSystem, composeUserPrompt, extract, extractUserPrompt, type ChatModel, type ChatResult } from "./llm";
import { alsoMentioned, fillStatedAges, memoryPatch, planTurn, type TicketPlan } from "./plan";
import { matchSafetyTopics, WEATHER_TOPIC } from "./safetyGate";
import type { Extraction, Lang } from "./schema";
import { validateReply } from "./validator";
import { factualReply } from "./factualReply";

/**
 * One customer turn, identical for voice and text (brief 7.4):
 * input → safety gate → extract → route → tools → compose → validate → save.
 */

export type TurnInput = {
  conversation_id: string;
  text: string;
  channel: "voice" | "text";
  customerName?: string | null;
};

export type TurnDeps = {
  store: Store;
  /** null when no AI key is configured: every turn then gets a safe template. */
  model: ChatModel | null;
  activities: Activity[];
  today: string;
  log?: (event: string, data: Record<string, unknown>) => void;
};

export type TurnResult = {
  reply: string;
  language: Lang;
  route: "safety" | "small_talk" | "out_of_scope" | "capped" | "clarify" | "answer" | "fallback";
  template: TemplateKey | null;
  ticket: TicketRow | null;
  /** How many times an LLM was asked to compose an answer (tests: never for templates). */
  composeCalls: number;
  showChips: boolean;
  /** Price breakdown and seat request for the chat card, straight from code-computed facts. */
  card?: ChatCard | null;
};

export type ChatCard = {
  activity: string | null;
  lines: { label: string; amount_inr: number }[];
  total_inr: number | null;
  hold: { when: string | null; seats: number | null } | null;
};

function cardFrom(facts: Record<string, unknown> | null): ChatCard | null {
  if (!facts) return null;
  const q = facts.quote as { lines?: { label: string; amount_inr: number }[]; total_inr?: number | null } | undefined;
  const h = facts.hold as { slot?: unknown; seats?: number } | undefined;
  if (!q?.lines?.length && !h) return null;
  // Price cards only for price or booking questions, and never when someone in the group isn't eligible.
  const intent = facts.intent as string | undefined;
  const blocked = Array.isArray(facts.eligibility) && (facts.eligibility as { result?: string }[]).some((e) => e.result === "not_eligible");
  if (!h && (blocked || !["price", "booking_request", "group_change", "availability"].includes(intent ?? ""))) return null;
  const slot = h?.slot as { starts_at?: string; date?: string; time?: string } | string | undefined;
  const when = typeof slot === "string" ? slot : slot?.starts_at ?? ([slot?.date, slot?.time].filter(Boolean).join(" ") || null);
  return {
    activity: (facts.activity as { name?: string } | undefined)?.name ?? null,
    lines: q?.lines ?? [],
    total_inr: q?.total_inr ?? null,
    hold: h ? { when: when ?? null, seats: h.seats ?? null } : null,
  };
}

const MAX_INPUT = 2000;

export async function runTurn(deps: TurnDeps, input: TurnInput): Promise<TurnResult> {
  const { store } = deps;
  const conv = await store.getConversation(input.conversation_id);
  if (!conv) throw new Error("Conversation not found.");
  const text = input.text.trim().slice(0, MAX_INPUT);
  const activities = deps.activities.filter((a) => a.operator_id === conv.operator_id);
  const memory = (await store.getMemory(conv.customer_id, conv.operator_id)) ?? {};
  const calls: ChatResult[] = [];
  let composeCalls = 0;
  let turnFacts: Record<string, unknown> | null = null;

  const customerMessageId = await store.insertMessage({ conversation_id: conv.id, role: "customer", content: text, input_mode: input.channel, tool_calls: null });
  // Reply in the language of *this* message, not whatever was used last time.
  const guessLang: Lang = messageLang(text);

  const respond = async (r: Omit<TurnResult, "composeCalls">, toolCalls: Record<string, unknown> = {}) => {
    await store.insertMessage({
      conversation_id: conv.id,
      role: "ai",
      content: r.reply,
      input_mode: null,
      tool_calls: {
        route: r.route,
        template: r.template,
        ticket_id: r.ticket?.id ?? null,
        // Latency and token use per call; no message text (brief 7.5: no raw PII in logs).
        llm: calls.map((c) => ({ provider: c.provider, ms: c.latencyMs, tokens: c.tokens })),
        ...toolCalls,
      },
    });
    deps.log?.("turn", { route: r.route, ticket: r.ticket?.status ?? null, llm: calls.map((c) => `${c.provider}:${c.latencyMs}ms`) });
    return { ...r, composeCalls, card: r.route === "safety" ? null : cardFrom(turnFacts) };
  };

  const saveTicket = async (plan: TicketPlan) =>
    (
      await createOrUpdateTicket(store, {
        operator_id: conv.operator_id,
        customer_id: conv.customer_id,
        conversation_id: conv.id,
        activity_id: null,
        ...plan,
        channel: input.channel,
      })
    ).ticket;

  // 1. Safety gate (code) runs first and always wins.
  const topics = matchSafetyTopics(text);

  // 2. Cost cap: after N off-topic messages in a row, no LLM until something looks on-topic.
  if (conv.out_of_scope_streak >= config.limits.outOfScopeStreakCap && !topics.length && !looksInScope(text, activities)) {
    return respond({ reply: t("out_of_scope_final", guessLang), language: guessLang, route: "capped", template: "out_of_scope_final", ticket: null, showChips: true });
  }

  // 3. Understand (LLM, structured JSON only).
  let x: Extraction | null = null;
  let providerDown = false;
  if (deps.model) {
    const out = await extract(deps.model, extractUserPrompt({ message: text, today: deps.today, activities, memory }));
    calls.push(...out.calls);
    if (out.ok) x = out.extraction;
    else providerDown = out.error === "provider_error";
  } else {
    providerDown = true;
  }
  // Code decides English vs Hinglish from the words; the model only breaks ties it can't see (Devanagari is always hi).
  const lang: Lang = guessLang === "hi" ? "hi" : guessLang === "hinglish" || x?.language === "hinglish" && HINGLISH.test(text) ? "hinglish" : "en";
  if (x && x.activity_id && !activities.some((a) => a.id === x!.activity_id)) x = { ...x, activity_id: null };
  // Long messages carry backstory; the model often mistakes it for an off-topic request.
  if (x && x.has_unrelated_part && text.length > 280) x = { ...x, has_unrelated_part: false };
  // Ages said in words the model may drop ("under 14", "12 saal"), so code can apply the age limit.
  if (x) x = fillStatedAges(x, text);

  // 4. Safety: keyword or the extractor's flag. Weather words in a reschedule are about the slot (Q17, s11).
  const weatherOnlyReschedule = topics.length > 0 && topics.every((tp) => tp === WEATHER_TOPIC) && !!x && ["reschedule", "cancellation"].includes(x.intent) && !x.safety_flag;
  if ((topics.length && !weatherOnlyReschedule) || (x && flagSupported(x))) {
    const activity = activities.find((a) => a.id === (x?.activity_id ?? memory.activity_id)) ?? null;
    const ticket = await saveTicket({
      type: "safety",
      status: "needs_human",
      summary: `${activity ? `${activity.name}. ` : ""}Safety question (${topics.join(", ") || "flagged by the assistant"}). Customer said: "${text.slice(0, 200)}"`,
      amount_at_stake_inr: 0,
      promise: "The operator will confirm for the customer's safety",
    });
    if (x) await saveMemory(store, conv, x, customerMessageId);
    await store.setOutOfScopeStreak(conv.id, 0);
    return respond({ reply: t("safety", lang), language: lang, route: "safety", template: "safety", ticket, showChips: false }, { safety_topics: topics });
  }

  if (!x) {
    if (providerDown) {
      // Both providers failed (or none configured): safe message and a person follows up.
      const ticket = await saveTicket({ type: "enquiry", status: "needs_human", summary: `The assistant could not answer. Customer said: "${text.slice(0, 200)}"`, amount_at_stake_inr: 0, promise: "The operator will reply" });
      return respond({ reply: t("fallback", lang), language: lang, route: "fallback", template: "fallback", ticket, showChips: false });
    }
    return respond({ reply: t("clarify", lang), language: lang, route: "clarify", template: "clarify", ticket: null, showChips: true });
  }

  // 5. Route by intent (code). Unsure → one clarifying question rather than "out of scope".
  if (x.confidence < config.ai.minConfidence && x.intent !== "small_talk") {
    return respond({ reply: t("clarify", lang), language: lang, route: "clarify", template: "clarify", ticket: null, showChips: true });
  }
  if (x.intent === "small_talk") {
    return respond({ reply: t("small_talk", lang), language: lang, route: "small_talk", template: "small_talk", ticket: null, showChips: true });
  }
  if (x.intent === "out_of_scope") {
    const streak = conv.out_of_scope_streak + 1;
    await store.setOutOfScopeStreak(conv.id, streak);
    const key: TemplateKey = streak >= config.limits.outOfScopeStreakCap ? "out_of_scope_final" : "out_of_scope";
    return respond({ reply: t(key, lang), language: lang, route: "out_of_scope", template: key, ticket: null, showChips: true });
  }
  await store.setOutOfScopeStreak(conv.id, 0);

  // 6. Tools and decisions (code).
  const activity = activities.find((a) => a.id === (x!.activity_id ?? null)) ?? null;
  const slots = activity ? await store.slotsForActivity(activity.id) : [];
  const plan = planTurn({ extraction: x, activity, slots, today: deps.today, memory, customerName: input.customerName, operatorActivities: activities });
  await saveMemory(store, conv, x, customerMessageId);
  const others = alsoMentioned(text, activities, activity);
  const people = x.group_size ?? (x.group.length || null);
  if (others.length)
    plan.facts.also_asked_about = others.map((o) => ({
      name: o.name,
      price_inr: o.price_inr,
      price_unit: o.price_unit,
      // Totals are computed here so the composer never does maths (the validator blocks new numbers).
      ...(o.price_inr != null && o.price_unit === "per_person" && people ? { total_for_group_inr: o.price_inr * people, group_size: people } : {}),
      rules: o.rules,
    }));
  turnFacts = plan.facts;

  if (plan.needsClarification) {
    return respond({ reply: withNote(t("clarify", lang), x, lang), language: lang, route: "clarify", template: "clarify", ticket: null, showChips: true });
  }

  let ticket: TicketRow | null = null;
  if (plan.ticket) {
    ticket = (
      await createOrUpdateTicket(store, {
        operator_id: conv.operator_id,
        customer_id: conv.customer_id,
        conversation_id: conv.id,
        activity_id: activity?.id ?? null,
        ...plan.ticket,
        channel: input.channel,
      })
    ).ticket;
    if (plan.hold) await requestHold(store, { ...plan.hold, ticket_id: ticket.id });
  }
  const hasConfirmedHold = ticket ? (await store.holdsForTicket(ticket.id)).some((h) => h.status === "confirmed") : false;

  // 7. Compose (LLM, tool results only) and 8. validate (code).
  let reply: string | null = null;
  if (deps.model) {
    try {
      composeCalls++;
      const res = await deps.model.complete({ system: composeSystem(lang), user: composeUserPrompt({ message: text, facts: plan.facts }), temperature: 0.3, maxTokens: 400 });
      calls.push(res);
      reply = res.text.trim();
    } catch {
      reply = null;
    }
  }

  if (reply) {
    const verdict = validateReply({ reply, facts: plan.facts, customerText: text, hasConfirmedHold });
    if (!verdict.ok) {
      // Reason only: the detail can quote customer text.
      deps.log?.("validator_blocked", { reason: verdict.reason });
      if (ticket) await store.insertTicketEvents([{ ticket_id: ticket.id, actor: "system", event: "validator_blocked", detail: { reason: verdict.reason } }]);
      reply = null;
      if (!ticket) ticket = await saveTicket({ type: "enquiry", status: "pending_operator", summary: `${activity ? `${activity.name}. ` : ""}The assistant's answer was held back. Customer said: "${text.slice(0, 200)}"`, amount_at_stake_inr: 0, promise: "The operator will reply" });
      const factual = FACTUAL_INTENTS.has(x.intent) ? factualReply(plan.facts, lang) : null;
      return respond(
        { reply: withNote(factual ?? t("operator_will_confirm", lang), x, lang), language: lang, route: "fallback", template: "operator_will_confirm", ticket, showChips: false },
        { validator: verdict.reason },
      );
    }
    return respond({ reply: withNote(reply, x, lang), language: lang, route: "answer", template: null, ticket, showChips: false }, { intent: x.intent });
  }

  // Composer unavailable: safe template; the operator follows up.
  if (!ticket || ticket.status === "ai_resolved") {
    ticket = await saveTicket({ type: ticket?.type ?? "enquiry", status: "needs_human", summary: `${activity ? `${activity.name}. ` : ""}The assistant could not phrase an answer. Customer said: "${text.slice(0, 200)}"`, amount_at_stake_inr: 0, promise: "The operator will reply" });
  }
  const factual = FACTUAL_INTENTS.has(x.intent) ? factualReply(plan.facts, lang) : null;
  return respond({ reply: withNote(factual ?? t("fallback", lang), x, lang), language: lang, route: "fallback", template: "fallback", ticket, showChips: false });
}

const HINGLISH = /\b(mujhe|mujhko|hai|hain|hoga|karna|karni|kal|aaj|log|logon|logo|chahiye|kitna|kitne|kya|nahi|saal|ke liye|kaunsa|kaunsi|batao|bhai|yaar|paisa|kab)\b/i;

export function messageLang(text: string): Lang {
  if (/[ऀ-ॿ]/.test(text)) return "hi";
  return HINGLISH.test(text) ? "hinglish" : "en";
}

/** Intents whose answer is fully computed by code, so a factual fallback is safe. */
const FACTUAL_INTENTS = new Set(["price", "eligibility", "booking_request", "group_change"]);

function withNote(reply: string, x: Extraction, lang: Lang) {
  return x.has_unrelated_part ? `${reply} ${t("bookings_only_note", lang)}` : reply;
}

async function saveMemory(store: Store, conv: { customer_id: string; operator_id: string }, x: Extraction, messageId: string) {
  await updateMemory(store, { customer_id: conv.customer_id, operator_id: conv.operator_id, patch: memoryPatch(x), source_message_id: messageId });
}

/**
 * The extractor's safety_flag is a second net, but a flag on a person described only by age,
 * weight or height is ignored: code checks those limits (seen live: "my 13 year old son" flagged).
 */
export function flagSupported(x: Extraction): boolean {
  if (!x.safety_flag) return false;
  const reason = x.group.some((p) => p.conditions.length > 0 || p.can_swim === false || p.has_guardian === false || p.can_stand_long === false);
  if (reason) return true;
  const onlyNumbers = x.group.length > 0 && x.group.every((p) => p.age != null || p.weight_kg != null || p.height_cm != null);
  return !onlyNumbers;
}

const BOOKING_WORDS = /\b(book|booking|slot|seat|price|cost|kitna|kitne|rate|refund|cancel|reschedule|date|kal|tomorrow|today|aaj|age|weight|available|availability|group|log|people|ticket)\b/i;

/** Code-only check used while the off-topic cap is on (no LLM may be called). */
export function looksInScope(text: string, activities: Activity[]): boolean {
  if (BOOKING_WORDS.test(text)) return true;
  const lower = text.toLowerCase();
  return activities.some((a) => a.name.toLowerCase().split(/[^a-z]+/).some((w) => w.length > 4 && lower.includes(w)) || lower.includes(a.id.split("_")[0]));
}
