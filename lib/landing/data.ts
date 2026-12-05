/**
 * Facts for the landing page, read from data/seed_data.json.
 * Prices, counts and seats are computed here so the page never hardcodes a number.
 */
import seed from "@/data/seed_data.json";

type SeedActivity = (typeof seed.activities)[number] & {
  minimum_charge_per_trip_inr?: number;
  weight_bands?: { from_kg: number; to_kg: number; surcharge_inr: number }[];
};

export type Operator = {
  id: string;
  name: string;
  location: string;
  owner: string;
  languages: string[];
  activityCount: number;
};

export type ActivitySummary = {
  id: string;
  name: string;
  operatorId: string;
  operatorName: string;
  location: string;
  priceLabel: string;
  durationLabel: string;
  verified: boolean;
};

const activities = seed.activities as SeedActivity[];

export const demoToday: string = seed._meta.today;

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  hinglish: "Hinglish",
  ml: "Malayalam",
};

export function languageName(code: string): string {
  return LANGUAGE_NAMES[code] ?? code;
}

export const operators: Operator[] = seed.operators.map((op) => ({
  ...op,
  activityCount: activities.filter((a) => a.operator_id === op.id).length,
}));

export function operatorById(id: string): Operator | undefined {
  return operators.find((op) => op.id === id);
}

const inr = new Intl.NumberFormat("en-IN");
export const formatInr = (n: number) => `₹${inr.format(n)}`;

const UNIT_LABELS: Record<string, string> = {
  per_person: "per person",
  per_boat: "per boat",
  per_camel: "per camel",
  per_vehicle: "per vehicle",
  per_rider: "per rider",
};

function priceLabel(a: SeedActivity): string {
  if (a.price_unit === "free") return "Free, no ticket";
  if (a.price_inr === null || a.price_inr === undefined) return "Priced by the operator";
  const base = `${formatInr(a.price_inr)} ${UNIT_LABELS[a.price_unit] ?? ""}`.trim();
  return a.minimum_charge_per_trip_inr
    ? `${base}, min ${formatInr(a.minimum_charge_per_trip_inr)} a trip`
    : base;
}

function durationLabel(minutes: number): string {
  if (minutes >= 1440) return `${Math.round(minutes / 1440)} days`;
  if (minutes >= 600) return "Overnight";
  if (minutes >= 60) {
    const h = minutes / 60;
    return `${Number.isInteger(h) ? h : h.toFixed(1)} h`;
  }
  return `${minutes} min`;
}

export function activityById(id: string): SeedActivity {
  const a = activities.find((x) => x.id === id);
  if (!a) throw new Error(`Activity ${id} is not in seed_data.json`);
  return a;
}

export const activitySummaries: ActivitySummary[] = activities.map((a) => ({
  id: a.id,
  name: a.name,
  operatorId: a.operator_id,
  operatorName: operatorById(a.operator_id)?.name ?? a.operator_id,
  location: a.location,
  priceLabel: priceLabel(a),
  durationLabel: durationLabel(a.duration_min),
  verified: a.rules_status === "published",
}));

export function summaryById(id: string): ActivitySummary {
  const s = activitySummaries.find((x) => x.id === id);
  if (!s) throw new Error(`Activity ${id} is not in seed_data.json`);
  return s;
}

/* ---------- Slots (same rules the seed script will use: templates, then overrides) ---------- */

type Template = { times: string[]; capacity: number };
const templates = seed.slot_generation.templates as Record<string, Template>;
const overrides = seed.slot_overrides as {
  activity_id: string;
  date: string;
  time: string;
  booked?: number;
  status?: string;
}[];

export const slotDays: string[] = Array.from({ length: seed.slot_generation.days }, (_, i) => {
  const d = new Date(`${seed.slot_generation.start_date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + i);
  return d.toISOString().slice(0, 10);
});

export const totalSlots: number = Object.values(templates).reduce(
  (sum, t) => sum + t.times.length * slotDays.length,
  0,
);

/** Seats left in each of an activity's slots on a date. Cancelled slots report null. */
export function seatsOn(activityId: string, date: string): { time: string; seatsLeft: number | null }[] {
  const t = templates[activityId];
  if (!t) return [];
  return t.times.map((time) => {
    const o = overrides.find((x) => x.activity_id === activityId && x.date === date && x.time === time);
    if (o?.status === "cancelled") return { time, seatsLeft: null };
    return { time, seatsLeft: t.capacity - (o?.booked ?? 0) };
  });
}

export function capacityOf(activityId: string): number | undefined {
  return templates[activityId]?.capacity;
}

export const safetyTopicCount: number = seed.safety_escalation.topics.length;
export const safetyTopicIds: string[] = seed.safety_escalation.topics.map((t) => t.id);
export const activityCount: number = activities.length;
