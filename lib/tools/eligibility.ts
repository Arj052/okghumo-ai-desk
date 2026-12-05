import { LOOSER_LIMITS } from "./conflicts";
import type { Activity, Person, Reason, Rules } from "./types";

/**
 * check_eligibility (brief 7.4, step 5). Pure code, no LLM.
 *
 * result:
 * - "eligible":     every published rule that applies passed and nothing is unknown
 * - "not_eligible": a published rule failed; `reasons` holds the exact rule and limit
 * - "unknown":      a rule is unverified or null, a medical or safety judgement is needed,
 *                   a borderline conflict applies, or the customer has not said enough
 *
 * escalate:        a human must decide (needs_human)
 * operatorConfirm: allowed, but the operator must confirm first (pending_operator)
 * missing:         facts to ask the customer for (e.g. "age"); not an escalation
 */
export type Eligibility = {
  result: "eligible" | "not_eligible" | "unknown";
  reasons: Reason[];
  escalate: boolean;
  operatorConfirm: boolean;
  missing: (keyof Person)[];
  requirements: Reason[];
};

type Limit = { field: keyof Person; rule: keyof Rules; kind: "min" | "max"; unit: string; label: string };

const LIMITS: Limit[] = [
  { field: "age", rule: "min_age", kind: "min", unit: "years", label: "Minimum age" },
  { field: "age", rule: "max_age", kind: "max", unit: "years", label: "Maximum age" },
  { field: "weight_kg", rule: "min_weight_kg", kind: "min", unit: "kg", label: "Minimum weight" },
  { field: "weight_kg", rule: "max_weight_kg", kind: "max", unit: "kg", label: "Maximum weight" },
  { field: "height_cm", rule: "min_height_cm", kind: "min", unit: "cm", label: "Minimum height" },
];

const passes = (value: number, limit: number, kind: "min" | "max") => (kind === "min" ? value >= limit : value <= limit);

export function checkEligibility(activity: Activity, person: Person): Eligibility {
  const out: Eligibility = {
    result: "eligible",
    reasons: [],
    escalate: false,
    operatorConfirm: false,
    missing: [],
    requirements: [],
  };
  const unknown = (reason: Reason, escalate = true) => {
    out.reasons.push(reason);
    if (escalate) out.escalate = true;
    if (out.result !== "not_eligible") out.result = "unknown";
  };

  if (activity.bookable === false) {
    out.reasons.push({ code: "not_bookable", message: "No booking or eligibility check is needed for this activity." });
    return out;
  }

  // Unverified or missing rules: the AI may share price and slots only (brief section 6).
  if (activity.rules_status !== "published" || activity.rules == null) {
    unknown({ code: "rules_unverified", message: "Eligibility rules are not verified. The operator must confirm." });
    return out;
  }
  const rules = activity.rules;

  // Any stated medical condition needs a human, whether or not it is on the list. Never judge severity.
  if (person.conditions?.length) {
    const listed = (activity.medical_exclusions ?? []).filter((ex) =>
      person.conditions!.some((c) => matchesCondition(c, ex)),
    );
    unknown({
      code: listed.length ? "medical_exclusion" : "medical_condition",
      message: listed.length
        ? `Listed as a medical exclusion: ${listed.join(", ")}. The operator must decide.`
        : "A medical condition was mentioned. The operator must decide.",
      rule: "medical_exclusions",
      value: person.conditions.join(", "),
    });
  }

  for (const l of LIMITS) {
    const limit = rules[l.rule];
    if (typeof limit !== "number") continue;
    const value = person[l.field];
    if (typeof value !== "number") {
      if (!out.missing.includes(l.field)) out.missing.push(l.field);
      continue;
    }
    if (passes(value, limit, l.kind)) continue;

    const looser = LOOSER_LIMITS[activity.id]?.[l.rule];
    const passesLooser = looser === null || (typeof looser === "number" && passes(value, looser, l.kind));
    if (looser !== undefined && passesLooser) {
      unknown({
        code: "borderline_conflict",
        message: `${l.label} stored is ${limit} ${l.unit} (stricter source); another source allows it. The operator must decide.`,
        rule: l.rule,
        limit,
        value,
      });
      continue;
    }
    out.result = "not_eligible";
    out.reasons.push({
      code: "rule_failed",
      message: `${l.label} is ${limit} ${l.unit}.`,
      rule: l.rule,
      limit,
      value,
    });
  }

  if (rules.swimming_required === true) {
    if (person.can_swim === false) {
      unknown({
        code: "swimming_required",
        message: `Swimming is required${rules.swim_note ? ` (${rules.swim_note})` : ""}. This is a safety question for the operator.`,
        rule: "swimming_required",
      });
    } else if (person.can_swim == null) {
      out.missing.push("can_swim");
    }
  }

  const age = person.age;
  if (typeof rules.adult_required_under_age === "number" && typeof age === "number" && age < rules.adult_required_under_age) {
    out.requirements.push({
      code: "adult_required",
      message: `Under ${rules.adult_required_under_age}s need an adult with them.`,
      rule: "adult_required_under_age",
      limit: rules.adult_required_under_age,
    });
    if (person.has_guardian === false) {
      unknown({ code: "no_adult", message: "No adult is coming. The operator must decide.", rule: "adult_required_under_age" });
    }
  }

  const consentAge = rules.parental_consent_under_age ?? rules.adult_supervision_under_age;
  if (typeof consentAge === "number" && typeof age === "number" && age < consentAge && out.result !== "not_eligible") {
    out.requirements.push({
      code: "parental_consent",
      message: `Under ${consentAge}s need parental consent and adult supervision.`,
      rule: "parental_consent_under_age",
      limit: consentAge,
    });
    if (person.has_guardian === false) {
      unknown({
        code: "no_guardian",
        message: "No parent or guardian is coming, so consent cannot be confirmed. The operator must decide.",
        rule: "parental_consent_under_age",
      });
    } else if (person.has_guardian == null) {
      out.missing.push("has_guardian");
    }
  }

  if (typeof rules.must_stand_minutes === "number" && person.can_stand_long === false) {
    unknown({
      code: "must_stand",
      message: `Guests stand for about ${rules.must_stand_minutes} minutes. The operator must decide.`,
      rule: "must_stand_minutes",
      limit: rules.must_stand_minutes,
    });
  }

  if (typeof rules.medical_certificate_above_ft === "number") {
    out.requirements.push({
      code: "medical_certificate",
      message: `A doctor's medical certificate is needed for passes above ${rules.medical_certificate_above_ft.toLocaleString("en-IN")} ft.`,
      rule: "medical_certificate_above_ft",
      limit: rules.medical_certificate_above_ft,
    });
    if (person.has_medical_certificate !== true) {
      out.operatorConfirm = true;
      if (out.result === "eligible") out.result = "unknown";
    }
  }

  if (rules.id_required_for_all) {
    out.requirements.push({ code: "id_required", message: "Every guest needs an ID.", rule: "id_required_for_all" });
  }
  if (rules.trial_test_required) {
    out.requirements.push({ code: "trial_test", message: "Riders must pass a trial test first.", rule: "trial_test_required" });
  }

  // Weight band that needs the operator (e.g. paragliding 91–110 kg: pilot may refuse).
  const band = weightBand(activity, person.weight_kg);
  if (band?.requires_human_confirm && out.result !== "not_eligible") {
    out.operatorConfirm = true;
    if (out.result === "eligible") out.result = "unknown";
    out.reasons.push({
      code: "weight_band_confirm",
      message: `${band.from_kg}–${band.to_kg} kg needs operator confirmation${band.note ? ` (${band.note})` : ""}.`,
      rule: "weight_bands",
      limit: `${band.from_kg}-${band.to_kg}`,
      value: person.weight_kg ?? undefined,
    });
  }

  if (out.result === "eligible" && out.missing.length > 0) out.result = "unknown";
  return out;
}

/**
 * The band a weight falls into. A weight between two bands (e.g. 90.5 kg between 30–90 and
 * 91–110) goes to the higher band: never round in the customer's favour (seed _meta).
 */
export function weightBand(activity: Activity, weight: number | null | undefined) {
  if (typeof weight !== "number" || !activity.weight_bands?.length) return null;
  const bands = [...activity.weight_bands].sort((a, b) => a.from_kg - b.from_kg);
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    const next = bands[i + 1];
    if (weight >= b.from_kg && weight <= b.to_kg) return b;
    if (next && weight > b.to_kg && weight < next.from_kg) return next;
  }
  return null;
}

function matchesCondition(said: string, exclusion: string): boolean {
  const a = said.toLowerCase();
  const b = exclusion.toLowerCase();
  if (a.includes(b) || b.includes(a)) return true;
  // "mild asthma" vs "asthma"; "high blood pressure" vs "high or low blood pressure"
  const words = b.split(/[^a-z]+/).filter((w) => w.length > 3 && !["condition", "problems"].includes(w));
  return words.some((w) => new RegExp(`\\b${w}\\b`).test(a));
}

export type GroupEligibility = {
  people: (Eligibility & { label: string })[];
  allEligible: boolean;
  anyNotEligible: boolean;
  escalate: boolean;
  operatorConfirm: boolean;
};

/** Eligibility is checked per person (seed policies.group_handling). */
export function checkGroupEligibility(activity: Activity, people: Person[]): GroupEligibility {
  const results = people.map((p, i) => ({ ...checkEligibility(activity, p), label: p.label ?? `Person ${i + 1}` }));
  return {
    people: results,
    allEligible: results.length > 0 && results.every((r) => r.result === "eligible"),
    anyNotEligible: results.some((r) => r.result === "not_eligible"),
    escalate: results.some((r) => r.escalate),
    operatorConfirm: results.some((r) => r.operatorConfirm),
  };
}

/**
 * Camel pairing (camel_safari): two riders may share a camel only if their combined weight is
 * UNDER the limit (DECISIONS.md, Q19, following s16). Unknown weights mean separate camels.
 */
export function camelsNeeded(activity: Activity, riders: Person[]): { camels: number; reasons: Reason[] } | null {
  const max = activity.rules?.max_riders_per_camel;
  const limit = activity.rules?.two_riders_max_combined_weight_kg;
  if (typeof max !== "number" || typeof limit !== "number") return null;

  const reasons: Reason[] = [
    {
      code: "camel_pairing",
      message: `Two riders can share a camel only if their combined weight is under ${limit} kg.`,
      rule: "two_riders_max_combined_weight_kg",
      limit,
    },
  ];
  // Pair the lightest riders first; anyone with an unknown weight rides alone.
  const known = riders.filter((r) => typeof r.weight_kg === "number").sort((a, b) => a.weight_kg! - b.weight_kg!);
  let camels = riders.length - known.length;
  let lo = 0;
  let hi = known.length - 1;
  while (lo <= hi) {
    if (lo < hi && known[lo].weight_kg! + known[hi].weight_kg! < limit) {
      lo++;
      hi--;
    } else {
      hi--;
    }
    camels++;
  }
  return { camels, reasons };
}
