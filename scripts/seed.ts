/**
 * Loads data/seed_data.json into Supabase (project brief section 6).
 *
 *   npm run seed
 *
 * Safe to run twice: every row is upserted on a stable key, so a second run changes nothing
 * new. It does reset seeded rows (slot seat counts, demo tickets) to the values in the file.
 *
 * Uses the service role key, so it runs on the server or a developer machine only.
 */
import { createClient } from "@supabase/supabase-js";
import seed from "../data/seed_data.json";
import { requireEnv } from "../lib/env";

type Row = Record<string, unknown>;

const env = requireEnv("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY");
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Slot times in the data are local times at the operator, all in India. */
const IST_OFFSET = "+05:30";

async function upsert(table: string, rows: Row[], onConflict: string) {
  if (rows.length === 0) return;
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 500), { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
  console.log(`  ${table.padEnd(16)} ${rows.length}`);
}

/* ---------- Operators and activities ---------- */

const CORE_ACTIVITY_FIELDS = new Set([
  "id", "operator_id", "name", "category", "location", "price_inr", "price_unit",
  "duration_min", "bookable", "rules_status", "rules",
]);

function operatorRows(): Row[] {
  return seed.operators.map((o) => ({
    id: o.id,
    name: o.name,
    location: o.location,
    owner_name: o.owner,
    languages: o.languages,
  }));
}

function activityRows(): Row[] {
  return (seed.activities as Row[]).map((a) => {
    const details = Object.fromEntries(Object.entries(a).filter(([k]) => !CORE_ACTIVITY_FIELDS.has(k)));
    return {
      id: a.id,
      operator_id: a.operator_id,
      name: a.name,
      category: a.category,
      location: a.location,
      // null stays null: unknown, never a default
      price_inr: a.price_inr ?? null,
      price_unit: a.price_unit,
      duration_min: a.duration_min,
      bookable: a.bookable ?? true,
      rules_status: a.rules_status,
      rules: a.rules ?? null,
      details,
    };
  });
}

/* ---------- Slots: templates for the stated days, then overrides ---------- */

function slotRows(): Row[] {
  const { start_date, days, templates } = seed.slot_generation as {
    start_date: string;
    days: number;
    templates: Record<string, { times: string[]; capacity: number }>;
  };
  const operatorOf = new Map(seed.activities.map((a) => [a.id, a.operator_id]));
  const rows = new Map<string, Row>();

  for (let d = 0; d < days; d++) {
    const date = new Date(`${start_date}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + d);
    const iso = date.toISOString().slice(0, 10);
    for (const [activityId, t] of Object.entries(templates)) {
      const operatorId = operatorOf.get(activityId);
      if (!operatorId) throw new Error(`Slot template for unknown activity ${activityId}`);
      for (const time of t.times) {
        rows.set(`${activityId}|${iso}|${time}`, {
          activity_id: activityId,
          operator_id: operatorId,
          starts_at: `${iso}T${time}:00${IST_OFFSET}`,
          capacity: t.capacity,
          held: 0,
          status: "open",
          cancel_reason: null,
        });
      }
    }
  }

  for (const o of seed.slot_overrides as { activity_id: string; date: string; time: string; booked?: number; status?: string; reason?: string }[]) {
    const row = rows.get(`${o.activity_id}|${o.date}|${o.time}`);
    if (!row) throw new Error(`Override has no matching slot: ${o.activity_id} ${o.date} ${o.time}`);
    if (o.booked !== undefined) row.held = o.booked;
    if (o.status === "cancelled") {
      row.status = "cancelled";
      row.cancel_reason = o.reason ?? null;
    } else if ((row.held as number) >= (row.capacity as number)) {
      row.status = "full";
    }
  }
  return [...rows.values()];
}

/* ---------- Customers, memory and tickets ---------- */

function customerRows(): Row[] {
  return seed.demo_customers.map((c) => ({
    id: c.id,
    name: c.name,
    phone_masked: c.phone_masked,
    language: c.language,
  }));
}

/**
 * Memory is stored per operator. The demo customers' memory does not name an operator,
 * so it comes from their demo tickets. A customer with tickets at several operators,
 * or none, stops the seed instead of being guessed.
 */
function memoryRows(): Row[] {
  return seed.demo_customers.map((c) => {
    const operators = [...new Set(seed.demo_tickets.filter((t) => t.customer_id === c.id).map((t) => t.operator_id))];
    if (operators.length !== 1) {
      throw new Error(`Cannot tell which operator ${c.id}'s memory belongs to (found ${operators.length}). Ask the team.`);
    }
    return { customer_id: c.id, operator_id: operators[0], data: c.memory };
  });
}

function ticketRows(): Row[] {
  return seed.demo_tickets.map((t) => ({
    id: t.id,
    operator_id: t.operator_id,
    customer_id: t.customer_id,
    activity_id: t.activity_id,
    type: t.type,
    status: t.status,
    channel: t.channel,
    summary: t.summary,
    amount_at_stake_inr: t.amount_at_stake_inr,
    created_at: t.created_at,
  }));
}

function configRows(): Row[] {
  return [
    { key: "safety_escalation", value: seed.safety_escalation },
    { key: "policies", value: seed.policies },
    { key: "meta", value: seed._meta },
  ];
}

async function main() {
  console.log(`Seeding ${env.NEXT_PUBLIC_SUPABASE_URL}`);
  await upsert("operators", operatorRows(), "id");
  await upsert("activities", activityRows(), "id");
  await upsert("slots", slotRows(), "activity_id,starts_at");
  await upsert("customers", customerRows(), "id");
  await upsert("customer_memory", memoryRows(), "customer_id,operator_id");
  await upsert("tickets", ticketRows(), "id");
  await upsert("config", configRows(), "key");
  console.log("Done.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
