/**
 * Output validator (brief 7.4 step 7), pure code, before anything is sent:
 * (a) every number in the reply must appear in the tool results or the customer's own message;
 * (b) no "booked / confirmed / reserved" unless a confirmed seat hold exists;
 * (c) no medical, weather or safety advice.
 */

export type Verdict = { ok: true } | { ok: false; reason: "unknown_number" | "confirmation_phrase" | "advice" | "discount" | "internal" | "script" | "eligibility"; detail: string };

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

function asciiDigits(s: string) {
  return s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}

/** Numbers in a text, commas removed ("Rs 2,400" → 2400; "06" → 6). */
export function numbersIn(text: string): number[] {
  const out: number[] = [];
  for (const m of asciiDigits(text).matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    const n = Number(m[0].replace(/,/g, ""));
    if (Number.isFinite(n)) out.push(n);
  }
  return out;
}

/** Every number the reply may use: tool results, the customer's words, plus 12-hour forms of times. */
export function allowedNumbers(facts: unknown, customerText: string): Set<number> {
  const json = JSON.stringify(facts ?? {});
  const allowed = new Set<number>([...numbersIn(json), ...numbersIn(customerText)]);
  for (const m of json.matchAll(/\b(\d{2}):(\d{2})\b/g)) {
    const h = Number(m[1]);
    allowed.add(h % 12 === 0 ? 12 : h % 12);
  }
  // Counts of listed things ("4 slots are open", "2 activities").
  const walk = (v: unknown) => {
    if (Array.isArray(v)) {
      allowed.add(v.length);
      v.forEach(walk);
    } else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(facts);
  // Unit changes are not new facts: 240 minutes is 4 hours, 168 hours is 7 days.
  for (const n of [...allowed]) {
    if (n >= 60 && n % 30 === 0) allowed.add(n / 60);
    if (n >= 48 && n % 24 === 0) allowed.add(n / 24);
  }
  // A price times a stated count is correct arithmetic ("Rs 900 per camel, 2 camels = Rs 1800").
  const base = [...allowed];
  const counts = base.filter((n) => Number.isInteger(n) && n >= 2 && n <= 30);
  for (const c of counts) for (const n of base) if (n >= 100) allowed.add(c * n);
  // Month names come as words, but a date like 2026-12-06 may be read as "6 December 2026".
  return allowed;
}

const CONFIRM_WORDS = /\b(booked|confirmed|reserved|book ho gay[ai]|confirm ho gay[ai]|pakki ho gay[ai])\b|बुक हो गय|कन्फ़र्म हो गय|कन्फर्म हो गय|पक्की हो गय/giu;
const NEGATION = /\b(not|n't|no|never|cannot|can't|nahi|nahin|abhi tak)\b|नहीं/iu;

const ADVICE = [
  /\b(it'?s|it is|will be|should be|you(?:'ll| will) be) (perfectly |totally |completely )?(safe|fine|okay|ok)\b/i,
  /\bsafe hai\b|\bsurakshit hai\b|सुरक्षित है/i,
  /\b(don'?t|do not) worry\b|\bchinta mat\b/i,
  /\b(it|the weather) (will|won'?t|is going to) (rain|be sunny|be clear|storm)\b/i,
  /\b(take|consult) (your )?(medicine|inhaler|tablet|doctor'?s advice)\b/i,
  /\b(mild|light) (asthma|back pain|bp) is (fine|ok|okay)\b/i,
];

export function validateReply(input: { reply: string; facts: unknown; customerText: string; hasConfirmedHold: boolean; lang?: "en" | "hi" | "hinglish" }): Verdict {
  // A Hinglish or English reply must not drift into Devanagari halfway through.
  if (input.lang && input.lang !== "hi" && /[\u0900-\u097F]/.test(input.reply)) return { ok: false, reason: "script", detail: "devanagari" };
  const allowed = allowedNumbers(input.facts, input.customerText);
  for (const n of numbersIn(input.reply)) {
    if (!allowed.has(n)) return { ok: false, reason: "unknown_number", detail: String(n) };
  }

  if (!input.hasConfirmedHold) {
    for (const m of input.reply.matchAll(CONFIRM_WORDS)) {
      const before = input.reply.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0);
      const after = input.reply.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 12);
      // "not confirmed yet", "will be confirmed by the operator" are honest; "you are booked" is not.
      if (NEGATION.test(before) || /\bwill be\s*$|\bto be\s*$|\boperator\b/i.test(before) || /^\s*(by the operator|nahi)/i.test(after)) continue;
      return { ok: false, reason: "confirmation_phrase", detail: m[0] };
    }
  }

  // No discount is published (seed policies.discount): the reply may never offer one.
  const offer = input.reply.match(/\b\d+\s?%\s?(off|discount|chhoot|chhut)\b|\b(special|extra|group) discount\b|\bdiscount (de|dunga|denge|of)\b/i);
  if (offer) return { ok: false, reason: "discount", detail: offer[0] };

  // "Can't join" only when a published rule actually failed for someone.
  const no = input.reply.match(/\b(not eligible|isn'?t eligible|ineligible|can'?t join|cannot join|can not join|eligible nahi|join nahi kar)\b/i);
  if (no && !/not_eligible|borderline_conflict/.test(JSON.stringify(input.facts ?? {}))) return { ok: false, reason: "eligibility", detail: no[0] };

  // Internal words never reach a customer ("a needs_human ticket", "TOOL_RESULTS").
  const internal = input.reply.match(/\b(needs_human|pending_operator|ai_resolved|tool_results|tool results|json|ticket|signals?|escalat\w*)\b/i);
  if (internal) return { ok: false, reason: "internal", detail: internal[0] };

  for (const re of ADVICE) {
    const m = input.reply.match(re);
    if (m) return { ok: false, reason: "advice", detail: m[0] };
  }
  return { ok: true };
}
