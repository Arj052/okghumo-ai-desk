import "server-only";
import { cacheLife } from "next/cache";
import { currentCustomerId } from "@/lib/chat/customer";
import { activityById, DEMO_TODAY, seedData } from "@/lib/data/seed";
import { createAdminClient } from "@/lib/supabase/admin";

/** Data for the customer and agency desks: priced activities, operators, and this customer's own requests. */

export type DeskActivity = { id: string; category: string; name: string; operatorId: string; location: string; price: number | null; unit: string | null; rule: string | null };
export type DeskRequest = { id: string; title: string; status: string; when: string };
export type Departure = { id: string; activityId: string; activity: string; operatorId: string; date: string; time: string; seatsLeft: number; capacity: number; price: number | null; unit: string | null };

function ruleLine(r: Record<string, unknown> | undefined): string | null {
  if (!r) return null;
  const parts: string[] = [];
  if (typeof r.min_age === "number") parts.push(`Age ${r.min_age}${typeof r.max_age === "number" ? `–${r.max_age}` : "+"}`);
  if (typeof r.max_weight_kg === "number") parts.push(`${typeof r.min_weight_kg === "number" ? `${r.min_weight_kg}–` : "up to "}${r.max_weight_kg} kg`);
  return parts.length ? parts.join(" · ") : null;
}

export const deskActivities: DeskActivity[] = seedData.activities
  .filter((a) => typeof a.price_inr === "number")
  .map((a) => ({
    id: a.id,
    category: a.category as string,
    name: a.name,
    operatorId: a.operator_id,
    location: a.location,
    price: a.price_inr as number,
    unit: (a.price_unit as string | null) ?? null,
    rule: ruleLine(a.rules as Record<string, unknown> | undefined),
  }));

export const deskOperators = seedData.operators.map((o) => ({ id: o.id, name: o.name, location: o.location }));

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

export async function loadDeskData(limit = 6) {
  let requests: DeskRequest[] = [];
  try {
    const customerId = await currentCustomerId(false);
    if (customerId) {
      // Scoped by the customer's own id (signed-in profile or signed guest cookie).
      const { data } = await createAdminClient()
        .from("tickets")
        .select("id, activity_id, type, status, created_at")
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false })
        .limit(limit);
      requests = (data ?? []).map((t) => ({
        id: t.id as string,
        title: (t.activity_id && activityById(t.activity_id as string)?.name) || String(t.type).replace(/_/g, " "),
        status: t.status as string,
        when: fmt.format(new Date(t.created_at as string)),
      }));
    }
  } catch {
    requests = []; // Supabase not configured: empty list
  }
  return { activities: deskActivities, operators: deskOperators, requests, departures: await loadDepartures() };
}

const dayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });

/** Next open slots from the live database (seats = capacity − held), for the departures board. */
async function loadDepartures(limit = 8): Promise<Departure[]> {
  // Same board for every visitor: cached for 30 s so hundreds of page views make one query.
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 300 });
  try {
    const { data } = await createAdminClient()
      .from("slots")
      .select("id, activity_id, operator_id, starts_at, capacity, held, status")
      .gte("starts_at", `${DEMO_TODAY}T00:00:00+05:30`)
      .neq("status", "cancelled")
      .order("starts_at")
      .limit(60);
    const seen = new Set<string>();
    const out: Departure[] = [];
    for (const s of data ?? []) {
      // One row per activity so the board shows variety, not twelve rafting slots.
      if (seen.has(s.activity_id as string) || out.length >= limit) continue;
      const a = activityById(s.activity_id as string);
      if (!a) continue;
      seen.add(s.activity_id as string);
      const at = new Date(s.starts_at as string);
      out.push({
        id: s.id as string,
        activityId: a.id,
        activity: a.name,
        operatorId: s.operator_id as string,
        date: dayFmt.format(at),
        time: timeFmt.format(at),
        seatsLeft: Math.max(0, (s.capacity as number) - (s.held as number)),
        capacity: s.capacity as number,
        price: typeof a.price_inr === "number" ? a.price_inr : null,
        unit: (a.price_unit as string | null) ?? null,
      });
    }
    return out;
  } catch {
    return [];
  }
}
