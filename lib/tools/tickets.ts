import type { Store, TicketEvent, TicketRow, TicketStatus, TicketType } from "./store";

/**
 * create_or_update_ticket and request_hold (brief 7.4 step 5, 7.5 "Tickets").
 * One open ticket per conversation and activity: a change of mind updates it, never duplicates.
 * Every AI promise writes a ticket_events row.
 */

const STATUS_RANK: Record<TicketStatus, number> = { ai_resolved: 0, pending_operator: 1, needs_human: 2, closed: -1 };

/** The more urgent of two statuses; an open ticket is never downgraded by the AI. */
export function strongerStatus(a: TicketStatus, b: TicketStatus): TicketStatus {
  return STATUS_RANK[b] > STATUS_RANK[a] ? b : a;
}

export type TicketInput = {
  operator_id: string;
  customer_id: string | null;
  conversation_id: string | null;
  activity_id: string | null;
  type: TicketType;
  status: Exclude<TicketStatus, "closed">;
  channel: "voice" | "text" | "system";
  summary: string;
  amount_at_stake_inr?: number | null;
  due_note?: string | null;
  /** What the AI told the customer it would do, if anything. Logged as a promise. */
  promise?: string | null;
  actor?: TicketEvent["actor"];
};

export async function createOrUpdateTicket(
  store: Store,
  input: TicketInput,
): Promise<{ ticket: TicketRow; created: boolean }> {
  const amount = Math.max(0, Math.round(input.amount_at_stake_inr ?? 0));
  const actor = input.actor ?? "ai";
  const existing = await store.findOpenTicket({
    operator_id: input.operator_id,
    conversation_id: input.conversation_id,
    customer_id: input.customer_id,
    activity_id: input.activity_id,
  });

  const events: TicketEvent[] = [];
  let ticket: TicketRow;
  let created = false;

  if (existing) {
    const status = strongerStatus(existing.status, input.status);
    // A less urgent turn never rewrites a more urgent ticket (a safety question stays a safety ticket).
    const weaker = STATUS_RANK[input.status] < STATUS_RANK[existing.status] || (existing.type === "safety" && input.type !== "safety");
    const type = weaker ? existing.type : input.type;
    const summary = weaker ? existing.summary : input.summary;
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    if (existing.type !== type) changes.type = { from: existing.type, to: type };
    if (existing.status !== status) changes.status = { from: existing.status, to: status };
    if (amount && existing.amount_at_stake_inr !== amount) changes.amount_at_stake_inr = { from: existing.amount_at_stake_inr, to: amount };
    if (existing.summary !== summary) changes.summary = { from: existing.summary, to: summary };
    ticket = await store.updateTicket(existing.id, {
      type,
      status,
      summary,
      amount_at_stake_inr: amount || existing.amount_at_stake_inr,
      due_note: input.due_note ?? existing.due_note,
    });
    if (Object.keys(changes).length) events.push({ ticket_id: ticket.id, actor, event: "updated", detail: { changes } });
  } else {
    ticket = await store.insertTicket({
      operator_id: input.operator_id,
      customer_id: input.customer_id,
      conversation_id: input.conversation_id,
      activity_id: input.activity_id,
      type: input.type,
      status: input.status,
      channel: input.channel,
      summary: input.summary,
      amount_at_stake_inr: amount,
      due_note: input.due_note ?? null,
    });
    created = true;
    events.push({ ticket_id: ticket.id, actor, event: "created", detail: { type: input.type, status: input.status } });
  }

  if (input.promise) {
    events.push({ ticket_id: ticket.id, actor, event: "promised", detail: { promise: input.promise, done: false } });
  }
  if (events.length) await store.insertTicketEvents(events);
  return { ticket, created };
}

/**
 * request_hold: asks the operator to hold seats. Always "requested": only the operator confirms,
 * so the AI can never say "booked" (brief 7.4, validator rule b).
 */
export async function requestHold(store: Store, input: { slot_id: string; ticket_id: string; seats: number; label?: string }) {
  if (!Number.isInteger(input.seats) || input.seats <= 0) throw new Error("Seats must be a positive whole number.");
  const existing = (await store.holdsForTicket(input.ticket_id)).filter((h) => h.status === "requested");
  if (existing.length) await store.updateHolds(existing.map((h) => h.id), { status: "released" });
  const hold = await store.insertHold({ slot_id: input.slot_id, ticket_id: input.ticket_id, seats: input.seats, status: "requested" });
  await store.insertTicketEvents([
    {
      ticket_id: input.ticket_id,
      actor: "ai",
      event: "promised",
      detail: { promise: `Asked the operator to hold ${input.seats} seat${input.seats === 1 ? "" : "s"}${input.label ? ` (${input.label})` : ""}`, done: false, slot_id: input.slot_id },
    },
  ]);
  return hold;
}
