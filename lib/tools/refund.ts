import type { Activity, Reason } from "./types";

/**
 * calculate_refund (brief 7.4, step 5): stored cancellation tiers only.
 * The operator always approves refunds (seed policies.weather_cancellation_default).
 */
export type Refund = {
  activity_id: string;
  hours_before: number;
  /** null when no published policy covers this case: the operator decides. */
  refund_pct: number | null;
  refund_inr: number | null;
  tier: { hours_before_min: number; refund_pct: number; note?: string } | null;
  needs_operator_approval: boolean;
  escalate: boolean;
  reasons: Reason[];
};

export function calculateRefund(activity: Activity, hoursBefore: number, amountPaidInr?: number | null): Refund {
  const out: Refund = {
    activity_id: activity.id,
    hours_before: hoursBefore,
    refund_pct: null,
    refund_inr: null,
    tier: null,
    needs_operator_approval: true,
    escalate: false,
    reasons: [],
  };
  const c = activity.cancellation;

  if (c?.refundable === false) {
    out.refund_pct = 0;
    out.refund_inr = 0;
    out.reasons.push({ code: "non_refundable", message: "This booking is non-refundable." });
    return out;
  }

  if (!c?.tiers?.length) {
    out.escalate = true;
    out.reasons.push({ code: "policy_unverified", message: "The refund policy is not verified. The operator will decide." });
    return out;
  }

  // Highest threshold the customer still meets. Tiers say "at least N hours before".
  const tiers = [...c.tiers].sort((a, b) => b.hours_before_min - a.hours_before_min);
  const tier = tiers.find((t) => hoursBefore >= t.hours_before_min) ?? null;
  if (!tier) {
    out.escalate = true;
    out.reasons.push({ code: "no_tier", message: "No refund tier covers this. The operator will decide." });
    return out;
  }
  out.tier = tier;
  out.refund_pct = tier.refund_pct;
  if (typeof amountPaidInr === "number") out.refund_inr = Math.floor((amountPaidInr * tier.refund_pct) / 100);

  const higher = tiers.filter((t) => t.hours_before_min > tier.hours_before_min);
  const window = higher.length
    ? `${tier.hours_before_min}–${higher[higher.length - 1].hours_before_min} hours before`
    : `${tier.hours_before_min}+ hours before`;
  out.reasons.push({
    code: "refund_tier",
    message: `${tier.refund_pct}% refund when cancelling ${window}.${tier.note ? ` (${tier.note})` : ""}`,
    limit: tier.hours_before_min,
    value: tier.refund_pct,
  });
  return out;
}

/** Changes with too little notice go to the operator (e.g. zipline: 24 hours' notice). */
export function checkChangeNotice(activity: Activity, hoursBefore: number) {
  const need = activity.cancellation?.change_notice_hours;
  if (typeof need !== "number") return { known: false as const, allowed: null, need: null };
  return { known: true as const, allowed: hoursBefore >= need, need };
}
