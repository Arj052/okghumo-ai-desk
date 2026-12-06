import "server-only";
import { DEMO_TODAY, IST_OFFSET, activities } from "@/lib/data/seed";
import { createClient } from "@/lib/supabase/server";
import { toIst } from "@/lib/tools/supabaseStore";
import type { TicketRow, TicketStatus, TicketType } from "@/lib/tools/store";

/**
 * Everything the operator dashboard shows, read as the signed-in operator (RLS scopes it).
 * All numbers and the summary are computed here in code, never by an LLM (brief section 8).
 */

export type DashTicket = TicketRow & {
  customer_name: string | null;
  activity_name: string | null;
  customer_words: string | null;
  ai_said: string | null;
  open_holds: number;
  /** The operator's latest button press on this ticket, if any. */
  decision: "approve" | "decline" | "callback" | "done" | null;
};

export type Promise_ = { ticket_id: string; at: string; text: string; done: boolean; customer_name: string | null };
export type DashSlot = { id: string; activity_name: string; time: string; seats_left: number; capacity: number; status: string; reason: string | null; guests_to_move: number };

export type Dashboard = {
  operatorName: string;
  today: string;
  since: string;
  tickets: DashTicket[];
  counts: { total: number; ai: number; waiting: number; now: number; money: number };
  charts: {
    byType: { key: TicketType; value: number }[];
    byHour: { hour: string; value: number }[];
    who: { key: "ai" | "you"; value: number }[];
    topActivities: { name: string; value: number }[];
  };
  slots: DashSlot[];
  promises: Promise_[];
  redirected: number;
  customer: null | {
    id: string;
    name: string | null;
    memory: Record<string, unknown>;
    changes: { field: string; from: unknown; to: unknown; at: string }[];
  };
};

const OPEN: TicketStatus[] = ["pending_operator", "needs_human"];
const dayStart = `${DEMO_TODAY}T00:00:00${IST_OFFSET}`;
const dayEnd = `${DEMO_TODAY}T23:59:59${IST_OFFSET}`;

export async function loadDashboard(operatorId: string, customerId?: string | null): Promise<Dashboard> {
  const db = await createClient();

  const [opRes, ticketRes, slotRes, msgRes] = await Promise.all([
    db.from("operators").select("name").eq("id", operatorId).maybeSingle(),
    db
      .from("tickets")
      .select("id, operator_id, customer_id, conversation_id, activity_id, type, status, channel, summary, amount_at_stake_inr, due_note, created_at, updated_at, resolved_at")
      .eq("operator_id", operatorId)
      .order("created_at", { ascending: false })
      .limit(500),
    db.from("slots").select("id, activity_id, starts_at, capacity, held, status, cancel_reason").eq("operator_id", operatorId).gte("starts_at", dayStart).lte("starts_at", dayEnd).order("starts_at"),
    db.from("messages").select("tool_calls, conversations!inner(operator_id)").eq("conversations.operator_id", operatorId).eq("role", "ai").limit(2000),
  ]);

  // Today's tickets, plus any older ticket still open.
  const all = (ticketRes.data ?? []) as TicketRow[];
  const tickets = all.filter((t) => isToday(t.created_at) || OPEN.includes(t.status));
  const ids = tickets.map((t) => t.id);
  const customerIds = [...new Set(tickets.map((t) => t.customer_id).filter(Boolean))] as string[];
  const conversationIds = [...new Set(tickets.map((t) => t.conversation_id).filter(Boolean))] as string[];

  const [custRes, eventRes, convMsgRes, holdRes] = await Promise.all([
    customerIds.length ? db.from("customers").select("id, name").in("id", customerIds) : Promise.resolve({ data: [] }),
    ids.length ? db.from("ticket_events").select("ticket_id, actor, event, detail, created_at").in("ticket_id", ids).order("created_at") : Promise.resolve({ data: [] }),
    conversationIds.length
      ? db.from("messages").select("conversation_id, role, content, created_at").in("conversation_id", conversationIds).order("created_at", { ascending: false }).limit(400)
      : Promise.resolve({ data: [] }),
    ids.length ? db.from("slot_holds").select("ticket_id, status").in("ticket_id", ids).eq("status", "requested") : Promise.resolve({ data: [] }),
  ]);

  const names = new Map((custRes.data ?? []).map((c: { id: string; name: string | null }) => [c.id, c.name]));
  const events = (eventRes.data ?? []) as { ticket_id: string; actor: string; event: string; detail: Record<string, unknown>; created_at: string }[];
  const msgs = (convMsgRes.data ?? []) as { conversation_id: string; role: string; content: string }[];
  const holds = (holdRes.data ?? []) as { ticket_id: string }[];

  const dash: DashTicket[] = tickets.map((t) => {
    const lastCustomer = msgs.find((m) => m.conversation_id === t.conversation_id && m.role === "customer");
    const lastAi = msgs.find((m) => m.conversation_id === t.conversation_id && m.role === "ai");
    return {
      ...t,
      customer_name: t.customer_id ? (names.get(t.customer_id) ?? null) : null,
      activity_name: activities.find((a) => a.id === t.activity_id)?.name ?? null,
      customer_words: lastCustomer?.content ?? null,
      ai_said: lastAi?.content ?? null,
      open_holds: holds.filter((h) => h.ticket_id === t.id).length,
      decision: (events.filter((e) => e.ticket_id === t.id && e.actor === "operator" && ["approve", "decline", "callback", "done"].includes(e.event)).at(-1)?.event ?? null) as DashTicket["decision"],
    };
  });

  const todays = dash.filter((t) => isToday(t.created_at));
  const counts = {
    total: todays.length,
    ai: todays.filter((t) => t.status === "ai_resolved").length,
    waiting: dash.filter((t) => t.status === "pending_operator").length,
    now: dash.filter((t) => t.status === "needs_human").length,
    money: dash.filter((t) => OPEN.includes(t.status)).reduce((n, t) => n + (t.amount_at_stake_inr ?? 0), 0),
  };

  const typeCounts = new Map<TicketType, number>();
  const hourCounts = new Map<number, number>();
  const actCounts = new Map<string, number>();
  for (const t of todays) {
    typeCounts.set(t.type, (typeCounts.get(t.type) ?? 0) + 1);
    const h = Number(toIst(t.created_at).slice(11, 13));
    hourCounts.set(h, (hourCounts.get(h) ?? 0) + 1);
    if (t.activity_name) actCounts.set(t.activity_name, (actCounts.get(t.activity_name) ?? 0) + 1);
  }
  const hours = [...hourCounts.keys()];
  const [minH, maxH] = hours.length ? [Math.min(...hours), Math.max(...hours)] : [9, 18];
  const handledByYou = todays.filter((t) => t.status !== "ai_resolved").length;

  const operatorEvents = events.filter((e) => e.actor === "operator").map((e) => e.ticket_id);
  const promises: Promise_[] = events
    .filter((e) => e.actor === "ai" && e.event === "promised")
    .map((e) => {
      const t = dash.find((x) => x.id === e.ticket_id);
      return {
        ticket_id: e.ticket_id,
        at: e.created_at,
        text: String(e.detail?.promise ?? ""),
        done: Boolean(e.detail?.done) || t?.status === "closed" || t?.status === "ai_resolved" || operatorEvents.includes(e.ticket_id),
        customer_name: t?.customer_name ?? null,
      };
    })
    .reverse();

  const redirected = ((msgRes.data ?? []) as { tool_calls: { route?: string } | null }[]).filter((m) =>
    ["small_talk", "out_of_scope", "capped"].includes(m.tool_calls?.route ?? ""),
  ).length;

  const slots: DashSlot[] = ((slotRes.data ?? []) as { id: string; activity_id: string; starts_at: string; capacity: number; held: number; status: string; cancel_reason: string | null }[]).map((s) => ({
    id: s.id,
    activity_name: activities.find((a) => a.id === s.activity_id)?.name ?? s.activity_id,
    time: toIst(s.starts_at).slice(11, 16),
    seats_left: Math.max(0, s.capacity - s.held),
    capacity: s.capacity,
    status: s.status,
    reason: s.cancel_reason,
    guests_to_move: 0,
  }));

  // Guests still holding confirmed seats on a cancelled slot need moving (Q21 demo groups).
  const cancelledIds = slots.filter((s) => s.status === "cancelled").map((s) => s.id);
  if (cancelledIds.length) {
    const { data: stuck } = await db.from("slot_holds").select("slot_id, seats").in("slot_id", cancelledIds).eq("status", "confirmed");
    for (const h of (stuck ?? []) as { slot_id: string; seats: number }[]) {
      const slot = slots.find((s) => s.id === h.slot_id);
      if (slot) slot.guests_to_move += h.seats;
    }
  }

  let customer: Dashboard["customer"] = null;
  if (customerId) {
    const [memRes, chRes] = await Promise.all([
      db.from("customer_memory").select("data").eq("customer_id", customerId).eq("operator_id", operatorId).maybeSingle(),
      db.from("memory_events").select("field, old_value, new_value, created_at").eq("customer_id", customerId).eq("operator_id", operatorId).order("created_at", { ascending: false }).limit(10),
    ]);
    customer = {
      id: customerId,
      name: names.get(customerId) ?? null,
      memory: (memRes.data?.data as Record<string, unknown>) ?? {},
      changes: ((chRes.data ?? []) as { field: string; old_value: unknown; new_value: unknown; created_at: string }[]).map((c) => ({
        field: c.field,
        from: c.old_value,
        to: c.new_value,
        at: toIst(c.created_at).slice(11, 16),
      })),
    };
  }

  const firstToday = todays.map((t) => toIst(t.created_at)).sort()[0];
  return {
    operatorName: opRes.data?.name ?? operatorId,
    today: DEMO_TODAY,
    since: firstToday ? firstToday.slice(11, 16) : "06:00",
    tickets: dash,
    counts,
    charts: {
      byType: [...typeCounts].map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value),
      byHour: Array.from({ length: maxH - minH + 1 }, (_, i) => ({ hour: `${String(minH + i).padStart(2, "0")}:00`, value: hourCounts.get(minH + i) ?? 0 })),
      who: [
        { key: "ai", value: todays.length - handledByYou },
        { key: "you", value: handledByYou },
      ],
      topActivities: [...actCounts].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5),
    },
    slots,
    promises,
    redirected,
    customer,
  };
}

function isToday(iso: string) {
  return toIst(iso).startsWith(DEMO_TODAY);
}
