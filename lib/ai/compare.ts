import type { Activity } from "@/lib/tools/types";

/**
 * Factual differences between activities, computed in code (the composer never does maths).
 * Only like-for-like prices are compared (both per person, or both per boat...). No judgement of
 * safety, difficulty or fun: those stay with the operator.
 */
export function compareActivities(list: Activity[]) {
  const named = (a: Activity) => `${a.name} (${a.location})`;
  const out: Record<string, unknown> = { activities: list.map(named) };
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
  const unverified = list.filter((a) => a.rules_status !== "published").map((a) => a.name);
  if (unverified.length) out.rules_not_verified_for = unverified;
  return out;
}
