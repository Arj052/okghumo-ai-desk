import { weightBand } from "./eligibility";
import type { Activity, Person, Reason } from "./types";

/**
 * quote_price (brief 7.4, step 5). Every number comes from the stored data; the LLM never
 * computes a price. No discount is ever applied (seed policies.discount).
 */

export type QuoteLine = { label: string; amount_inr: number };

export type Quote = {
  activity_id: string;
  /** null when the total cannot be computed from stored numbers. */
  total_inr: number | null;
  lines: QuoteLine[];
  unknowns: Reason[];
  notes: Reason[];
};

export type QuoteInput = {
  people: Person[];
  /** Camels, boats or vehicles when the price is per unit. */
  units?: number | null;
  extras?: { rental?: boolean; combo?: boolean };
};

const inr = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;

export function quotePrice(activity: Activity, input: QuoteInput): Quote {
  const q: Quote = { activity_id: activity.id, total_inr: null, lines: [], unknowns: [], notes: [] };
  const n = input.people.length;

  if (activity.price_unit === "free" || activity.bookable === false) {
    q.total_inr = 0;
    q.notes.push({ code: "free", message: "Free and open to all. Nothing to buy." });
    return q;
  }

  if (activity.price_inr == null) {
    for (const [name, price] of Object.entries(activity.individual_prices_dummy ?? {})) {
      q.lines.push({ label: `${name.replace(/_/g, " ")} (individual price)`, amount_inr: price });
    }
    if (activity.combo_price?.status !== "published") {
      q.unknowns.push({ code: "combo_unverified", message: "No published combo price. The operator will quote." });
    }
    if (!q.lines.length) q.unknowns.push({ code: "price_unknown", message: "Price is not in the data." });
    return q;
  }

  const price = activity.price_inr;
  let base: number | null;
  switch (activity.price_unit) {
    case "per_person":
    case "per_rider":
      base = price * n;
      q.lines.push({ label: `${inr(price)} × ${n} ${n === 1 ? "person" : "people"}`, amount_inr: base });
      break;
    default: {
      const units = input.units ?? null;
      const unit = String(activity.price_unit).replace("per_", "");
      if (units == null) {
        base = null;
        q.notes.push({ code: "per_unit_price", message: `${inr(price)} per ${unit}.`, limit: price });
        q.unknowns.push({ code: "units_unknown", message: `How many ${unit}s are needed is not known yet.` });
      } else {
        base = price * units;
        q.lines.push({ label: `${inr(price)} × ${units} ${unit}${units === 1 ? "" : "s"}`, amount_inr: base });
      }
    }
  }
  if (base == null) return q;

  let total = base;

  if (typeof activity.minimum_charge_per_trip_inr === "number" && total < activity.minimum_charge_per_trip_inr) {
    const topUp = activity.minimum_charge_per_trip_inr - total;
    q.lines.push({ label: `Minimum charge per trip is ${inr(activity.minimum_charge_per_trip_inr)}`, amount_inr: topUp });
    total = activity.minimum_charge_per_trip_inr;
  }

  for (const [i, p] of input.people.entries()) {
    const who = p.label ?? (n > 1 ? `Person ${i + 1}` : "Weight");
    const band = weightBand(activity, p.weight_kg);
    if (band && band.surcharge_inr > 0) {
      q.lines.push({ label: `${who}: ${band.from_kg}–${band.to_kg} kg band`, amount_inr: band.surcharge_inr });
      total += band.surcharge_inr;
    }
    for (const s of activity.surcharges ?? []) {
      const amount = surchargeFor(s.condition, s.unit, s.amount_inr, p);
      if (amount === undefined) continue;
      if (amount === null) {
        q.unknowns.push({ code: "surcharge_needs_weight", message: `A surcharge applies above a weight; ${who.toLowerCase()} weight not given.` });
        continue;
      }
      if (amount > 0) {
        const kg = Math.ceil((p.weight_kg as number) - thresholdOf(s.condition)!);
        q.lines.push({ label: `${who}: ${inr(s.amount_inr)} × ${kg} kg above ${thresholdOf(s.condition)} kg`, amount_inr: amount });
        total += amount;
      }
    }
  }

  if (input.extras?.rental && activity.rental_addon) {
    q.unknowns.push({ code: "rental_unverified", message: "Rental price is not confirmed. The operator will quote it." });
  }

  q.total_inr = total;
  return q;
}

function thresholdOf(condition: string): number | null {
  const m = condition.match(/^weight_kg\s*>\s*(\d+(?:\.\d+)?)$/);
  return m ? Number(m[1]) : null;
}

/**
 * Supports the one surcharge format in the data: "weight_kg > N" charged per kg above N.
 * Part of a kilo counts as a whole kilo (never round in the customer's favour).
 * undefined = not applicable / unsupported format, null = needs the person's weight.
 */
function surchargeFor(condition: string, unit: string, amount: number, p: Person): number | null | undefined {
  const threshold = thresholdOf(condition);
  if (threshold == null || unit !== `per_kg_above_${threshold}`) return undefined;
  if (typeof p.weight_kg !== "number") return null;
  if (p.weight_kg <= threshold) return 0;
  return Math.ceil(p.weight_kg - threshold) * amount;
}
