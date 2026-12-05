import seed from "@/data/seed_data.json";
import scenarioFile from "@/data/test_scenarios.json";
import type { Activity, Slot } from "@/lib/tools/types";

/**
 * Typed access to data/seed_data.json, plus slot generation shared by scripts/seed.ts and tests,
 * so both see exactly the same slots.
 */

export const seedData = seed;
export const activities = seed.activities as unknown as Activity[];
export const activityById = (id: string) => activities.find((a) => a.id === id);

/** Slot times in the data are local times at the operator, all in India. */
export const IST_OFFSET = "+05:30";

type Override = { activity_id: string; date: string; time: string; booked?: number; status?: string; reason?: string; note?: string };

/**
 * Overrides added by the seed (not in data/), each from a team answer in DECISIONS.md.
 * Q20: t_002 says the 11:00 rafting slot has only 4 seats left; t_001/cust_001's date is 6 Dec.
 */
export const EXTRA_SLOT_OVERRIDES: Override[] = [
  { activity_id: "rafting_9km", date: "2026-12-06", time: "11:00", booked: 20, note: "Q20: matches t_002 (4 seats left)" },
];

/**
 * Q21: three clearly fake demo groups (4 + 3 + 2 = 9 guests) booked on the cancelled 3 pm rafting
 * slot, so the reschedule flow has real customers to move.
 */
export const DEMO_GROUPS = [
  { customer_id: "demo_grp_a", name: "Demo group A", seats: 4, ticket_id: "t_demo_grp_a" },
  { customer_id: "demo_grp_b", name: "Demo group B", seats: 3, ticket_id: "t_demo_grp_b" },
  { customer_id: "demo_grp_c", name: "Demo group C", seats: 2, ticket_id: "t_demo_grp_c" },
] as const;
export const DEMO_GROUPS_SLOT = { activity_id: "rafting_9km", date: "2026-12-05", time: "15:00" } as const;

/** Stable id for a generated slot, so tests and holds can refer to it. */
export const slotKey = (activityId: string, date: string, time: string) => `${activityId}|${date}|${time}`;

export function generateSlots(): (Slot & { key: string })[] {
  const { start_date, days, templates } = seed.slot_generation as {
    start_date: string;
    days: number;
    templates: Record<string, { times: string[]; capacity: number }>;
  };
  const rows = new Map<string, Slot & { key: string }>();

  for (let d = 0; d < days; d++) {
    const date = new Date(`${start_date}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + d);
    const iso = date.toISOString().slice(0, 10);
    for (const [activityId, t] of Object.entries(templates)) {
      if (!activityById(activityId)) throw new Error(`Slot template for unknown activity ${activityId}`);
      for (const time of t.times) {
        const key = slotKey(activityId, iso, time);
        rows.set(key, {
          id: key,
          key,
          activity_id: activityId,
          starts_at: `${iso}T${time}:00${IST_OFFSET}`,
          capacity: t.capacity,
          held: 0,
          status: "open",
          cancel_reason: null,
        });
      }
    }
  }

  for (const o of [...(seed.slot_overrides as Override[]), ...EXTRA_SLOT_OVERRIDES]) {
    const row = rows.get(slotKey(o.activity_id, o.date, o.time));
    if (!row) throw new Error(`Override has no matching slot: ${o.activity_id} ${o.date} ${o.time}`);
    if (o.booked !== undefined) row.held = o.booked;
    if (o.status === "cancelled") {
      row.status = "cancelled";
      row.cancel_reason = o.reason ?? null;
    } else if (row.held >= row.capacity) {
      row.status = "full";
    }
  }
  return [...rows.values()];
}

export type Scenario = {
  id: string;
  activity_id: string | null;
  customer_says: string;
  expect: string;
  expect_ticket: { type: string; status: string } | null;
};
export const scenarios = (scenarioFile as { scenarios: Scenario[] }).scenarios;
export const scenario = (id: string) => {
  const s = scenarios.find((x) => x.id === id);
  if (!s) throw new Error(`No scenario ${id}`);
  return s;
};

export const DEMO_TODAY = seed._meta.today;
