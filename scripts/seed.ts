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
import { DEMO_GROUPS, DEMO_GROUPS_SLOT, IST_OFFSET, activityById, generateSlots } from "../lib/data/seed";

type Row = Record<string, unknown>;

const env = requireEnv("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY");
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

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

/* ---------- Slots: templates for the stated days, then overrides (lib/data/seed.ts) ---------- */

function slotRows(): Row[] {
  return generateSlots().map(({ activity_id, starts_at, capacity, held, status, cancel_reason }) => ({
    activity_id,
    operator_id: activityById(activity_id)!.operator_id,
    starts_at,
    capacity,
    held,
    status,
    cancel_reason,
  }));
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

/** Q21: the 9 guests on the cancelled 3 pm rafting slot, as 3 clearly fake demo groups. */
function demoGroupCustomerRows(): Row[] {
  return DEMO_GROUPS.map((g) => ({ id: g.customer_id, name: g.name, phone_masked: null, language: "en" }));
}

function demoGroupTicketRows(): Row[] {
  return DEMO_GROUPS.map((g) => ({
    id: g.ticket_id,
    operator_id: "op_ganga",
    customer_id: g.customer_id,
    activity_id: DEMO_GROUPS_SLOT.activity_id,
    type: "booking_request",
    status: "closed",
    channel: "system",
    summary: `Demo booking: ${g.seats} seats on the 3 pm rafting slot (demo data)`,
    amount_at_stake_inr: 0,
    created_at: `${DEMO_GROUPS_SLOT.date}T08:00:00${IST_OFFSET}`,
  }));
}

/** Confirmed seats for the demo groups. Holds have no natural key, so they are replaced each run. */
async function seedDemoGroupHolds() {
  const startsAt = `${DEMO_GROUPS_SLOT.date}T${DEMO_GROUPS_SLOT.time}:00${IST_OFFSET}`;
  const { data: slot, error } = await db
    .from("slots")
    .select("id")
    .eq("activity_id", DEMO_GROUPS_SLOT.activity_id)
    .eq("starts_at", startsAt)
    .single();
  if (error || !slot) throw new Error(`slot_holds: cannot find the 3 pm rafting slot (${error?.message ?? "missing"})`);
  const ticketIds = DEMO_GROUPS.map((g) => g.ticket_id);
  const del = await db.from("slot_holds").delete().in("ticket_id", ticketIds);
  if (del.error) throw new Error(`slot_holds: ${del.error.message}`);
  const rows = DEMO_GROUPS.map((g) => ({ slot_id: slot.id, ticket_id: g.ticket_id, seats: g.seats, status: "confirmed" }));
  const ins = await db.from("slot_holds").insert(rows);
  if (ins.error) throw new Error(`slot_holds: ${ins.error.message}`);
  console.log(`  ${"slot_holds".padEnd(16)} ${rows.length}`);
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
  await upsert("customers", demoGroupCustomerRows(), "id");
  await upsert("tickets", demoGroupTicketRows(), "id");
  await seedDemoGroupHolds();
  await upsert("config", configRows(), "key");
  console.log("Done.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
