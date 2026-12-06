import type { Lang } from "./schema";

/**
 * Factual fallback (ported from the Lovable customer chat): when the composer is down or its
 * reply is held back, answer price and eligibility questions from code-computed facts only.
 * Every number comes straight from `facts`; nothing is calculated or invented here.
 * Returns null when the facts hold no price or eligibility answer.
 */

type Reason = { message?: unknown };
type EligFact = { person?: unknown; result?: unknown; reasons?: unknown };

const str = (v: unknown) => (typeof v === "string" ? v : null);
const inr = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;

export function factualReply(facts: Record<string, unknown>, lang: Lang): string | null {
  const activity = (facts.activity ?? null) as { name?: unknown } | null;
  const name = str(activity?.name) ?? null;
  const parts: string[] = [];

  const elig = Array.isArray(facts.eligibility) ? (facts.eligibility as EligFact[]) : [];
  const blocked = elig.filter((e) => e.result === "not_eligible");
  if (blocked.length) {
    for (const e of blocked) {
      const why = (Array.isArray(e.reasons) ? (e.reasons as Reason[]) : []).map((r) => str(r.message)).filter(Boolean).join(" ");
      const who = str(e.person);
      if (why) parts.push(who ? `${who}: ${why}` : why);
    }
    const alts = Array.isArray(facts.alternatives_for_people_who_cannot_join) ? (facts.alternatives_for_people_who_cannot_join as { name?: unknown }[]) : [];
    const altNames = alts.map((a) => str(a.name)).filter(Boolean);
    if (altNames.length) parts.push(lang === "en" ? `Could work instead: ${altNames.join(", ")}.` : `Iski jagah ho sakta hai: ${altNames.join(", ")}.`);
  } else if (elig.length && elig.every((e) => e.result === "eligible") && name) {
    parts.push(lang === "en" ? `Everyone fits the ${name} rules.` : `Sab log ${name} ke rules mein fit hain.`);
  }

  // Someone asked about rules but we could not settle it: state the published limits.
  const rules = (facts.activity as { rules?: Record<string, unknown> } | null)?.rules;
  if (!blocked.length && elig.length && !elig.every((e) => e.result === "eligible") && rules) {
    const r: string[] = [];
    if (typeof rules.min_age === "number") r.push(lang === "en" ? `minimum age ${rules.min_age}` : `kam se kam ${rules.min_age} saal`);
    if (typeof rules.max_age === "number") r.push(lang === "en" ? `maximum age ${rules.max_age}` : `zyada se zyada ${rules.max_age} saal`);
    if (typeof rules.min_weight_kg === "number" && typeof rules.max_weight_kg === "number") r.push(`${rules.min_weight_kg}-${rules.max_weight_kg} kg`);
    if (r.length) parts.push(lang === "en" ? `${name ?? "This activity"} rules: ${r.join(", ")}.` : `${name ?? "Is activity"} ke rules: ${r.join(", ")}.`);
  }

  const quote = (facts.quote ?? null) as { total_inr?: unknown } | null;
  if (quote && typeof quote.total_inr === "number" && quote.total_inr > 0 && name && !blocked.length) {
    parts.push(lang === "en" ? `${name} comes to ${inr(quote.total_inr)} in total.` : `${name} ka total ${inr(quote.total_inr)} hai.`);
  }

  // Still nothing: the price alone is a real answer.
  const a = (facts.activity ?? null) as { price_inr?: unknown; price_unit?: unknown; location?: unknown } | null;
  if (!parts.length && name && typeof a?.price_inr === "number") {
    const unit = str(a.price_unit)?.replace(/_/g, " ") ?? "";
    const where = str(a.location);
    parts.push(lang === "en" ? `${name}${where ? ` in ${where}` : ""} is ${inr(a.price_inr)} ${unit}.` : `${name}${where ? ` (${where})` : ""} ${inr(a.price_inr)} ${unit} hai.`);
  }
  if (!parts.length) return null;
  const hold = (facts.hold ?? null) as { requested?: unknown } | null;
  const tail =
    hold?.requested === true
      ? lang === "en" ? "Seat requested — the operator will confirm." : "Seat request bhej di hai — operator confirm karega."
      : lang === "en" ? "The operator will double-check this." : "Operator ise double-check karega.";
  return `${parts.join(" ")} ${tail}`;
}
