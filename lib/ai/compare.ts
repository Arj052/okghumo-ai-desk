import type { Activity } from "@/lib/tools/types";

/**
 * Factual differences between activities, computed in code (the composer never does maths).
 * Only like-for-like prices are compared (both per person, or both per boat...). No judgement of
 * safety, difficulty or fun: those stay with the operator.
 */
export function compareActivities(list: Activity[], groupSize?: number | null) {
  const out: Record<string, unknown> = { side_by_side: list.map((a) => sideBySide(a, groupSize)) };
  const priced = list.filter((a) => typeof a.price_inr === "number");
  const sameUnit = priced.length >= 2 && priced.every((a) => a.price_unit === priced[0].price_unit);
  if (sameUnit) {
    const byPrice = [...priced].sort((a, b) => a.price_inr! - b.price_inr!);
    const lo = byPrice[0];
    const hi = byPrice[byPrice.length - 1];
    if (hi.price_inr! > lo.price_inr!) {
      out.cheapest = { name: lo.name, price_inr: lo.price_inr, price_unit: lo.price_unit };
      out.priciest = { name: hi.name, price_inr: hi.price_inr, price_unit: hi.price_unit };
      out.price_difference_inr = hi.price_inr! - lo.price_inr!;
    } else out.same_price = true;
  }
  const timed = list.filter((a) => a.duration_min > 0);
  if (timed.length >= 2) {
    const byTime = [...timed].sort((a, b) => a.duration_min - b.duration_min);
    if (byTime[byTime.length - 1].duration_min > byTime[0].duration_min) {
      out.shortest = { name: byTime[0].name, duration_min: byTime[0].duration_min };
      out.longest = { name: byTime[byTime.length - 1].name, duration_min: byTime[byTime.length - 1].duration_min };
    }
  }
  const aged = list.filter((a) => a.rules_status === "published" && typeof a.rules?.min_age === "number");
  if (aged.length >= 2) {
    const byAge = [...aged].sort((a, b) => a.rules!.min_age! - b.rules!.min_age!);
    if (byAge[byAge.length - 1].rules!.min_age! > byAge[0].rules!.min_age!) out.youngest_allowed = { name: byAge[0].name, min_age: byAge[0].rules!.min_age };
  }
  const weighed = list.filter((a) => a.rules_status === "published" && typeof a.rules?.max_weight_kg === "number");
  if (weighed.length >= 2) {
    const byW = [...weighed].sort((a, b) => b.rules!.max_weight_kg! - a.rules!.max_weight_kg!);
    if (byW[0].rules!.max_weight_kg! > byW[byW.length - 1].rules!.max_weight_kg!) out.highest_weight_limit = { name: byW[0].name, max_weight_kg: byW[0].rules!.max_weight_kg };
  }
  const refunds = list.map((a) => ({ name: a.name, best: a.cancellation?.tiers?.length ? Math.max(...a.cancellation.tiers.map((t) => t.refund_pct)) : null }));
  const withRefund = refunds.filter((r) => r.best != null);
  if (withRefund.length && withRefund.length < list.length) out.only_these_publish_refund_rules = withRefund.map((r) => r.name);
  const unverified = list.filter((a) => a.rules_status !== "published").map((a) => a.name);
  if (unverified.length) out.rules_not_verified_for = unverified;
  return out;
}

/** Everything a customer might weigh up, for one activity. Missing means not published. */
function sideBySide(a: Activity, groupSize?: number | null) {
  const r = a.rules_status === "published" ? (a.rules ?? {}) : null;
  const tiers = a.cancellation?.tiers;
  return {
    name: a.name,
    location: a.location,
    price_inr: a.price_inr,
    price_unit: a.price_unit,
    ...(groupSize && a.price_inr != null && (a.price_unit === "per_person" || a.price_unit === "per_rider") ? { total_for_group_inr: a.price_inr * groupSize, group_size: groupSize } : {}),
    duration_min: a.duration_min,
    rules: r
      ? {
          age: [r.min_age ?? null, r.max_age ?? null],
          weight_kg: [r.min_weight_kg ?? null, r.max_weight_kg ?? null],
          min_height_cm: r.min_height_cm ?? null,
          swimming_required: r.swimming_required ?? null,
          id_required_for_all: r.id_required_for_all ?? null,
          trial_test_required: r.trial_test_required ?? null,
          adult_required_under_age: r.adult_required_under_age ?? r.adult_supervision_under_age ?? null,
        }
      : "not verified, the operator confirms",
    medical_exclusions: a.medical_exclusions?.length ? a.medical_exclusions : null,
    refund_if_cancelled: tiers?.length ? tiers.map((t) => ({ at_least_hours_before: t.hours_before_min, refund_pct: t.refund_pct })) : "not published, the operator confirms",
    weather_policy: a.weather_policy ?? null,
  };
}
