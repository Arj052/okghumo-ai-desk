import { slotDate, slotTime, viewSlot, type SlotView } from "./availability";
import type { Store, TicketRow } from "./store";
import { createOrUpdateTicket } from "./tickets";
import type { Activity, Slot } from "./types";

/**
 * reschedule_group (brief 7.4 step 5, dashboard "Cancel a slot"): when a slot is cancelled,
 * find the next open slots for ALL affected customers together and create ONE ticket.
 * Seats offered are "requested" holds: the operator confirms (or arranges refunds).
 */

export type AffectedGroup = { hold_id: string; ticket_id: string; customer_id: string | null; seats: number };
export type Move = { group: AffectedGroup; to: SlotView | null };

/** Plans moves without writing anything. Largest groups first so they can stay together. */
export function planReschedule(cancelled: Slot, slots: Slot[], groups: AffectedGroup[]): Move[] {
  const left = new Map(
    slots
      .filter((s) => s.activity_id === cancelled.activity_id && s.id !== cancelled.id && s.starts_at > cancelled.starts_at)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .map((s) => [s.id, viewSlot(s)] as const),
  );
  return [...groups]
    .sort((a, b) => b.seats - a.seats)
    .map((group) => {
      const target = [...left.values()].find((v) => v.status === "open" && v.seats_left >= group.seats) ?? null;
      if (target) target.seats_left -= group.seats;
      return { group, to: target ? { ...target, seats_left: target.seats_left + group.seats } : null };
    });
}

export async function rescheduleGroup(
  store: Store,
  input: { activity: Activity; slot_id: string; reason: string; actor: "operator" | "system" },
): Promise<{ ticket: TicketRow | null; moves: Move[] }> {
  const slots = await store.slotsForActivity(input.activity.id);
  const cancelled = slots.find((s) => s.id === input.slot_id);
  if (!cancelled) throw new Error("Slot not found.");

  await store.updateSlot(cancelled.id, { status: "cancelled", cancel_reason: input.reason });

  const holds = await store.holdsForSlot(cancelled.id, "confirmed");
  const groups: AffectedGroup[] = holds.map((h) => ({ hold_id: h.id, ticket_id: h.ticket_id, customer_id: h.customer_id, seats: h.seats }));
  // Seats booked without customer details in the data still need moving: one unnamed group.
  const unnamed = cancelled.held - groups.reduce((n, g) => n + g.seats, 0);
  if (unnamed > 0) groups.push({ hold_id: "", ticket_id: "", customer_id: null, seats: unnamed });
  const moves = planReschedule(cancelled, slots, groups);
  if (!groups.length) return { ticket: null, moves };

  const seats = groups.reduce((n, g) => n + g.seats, 0);
  const when = `${slotDate(cancelled.starts_at)} ${slotTime(cancelled.starts_at)}`;
  const plan = moves
    .map((m) => `${m.group.seats} seat${m.group.seats === 1 ? "" : "s"} → ${m.to ? `${m.to.date} ${m.to.time}` : "no open slot (refund request)"}`)
    .join("; ");

  const { ticket } = await createOrUpdateTicket(store, {
    operator_id: input.activity.operator_id,
    customer_id: null,
    conversation_id: null,
    activity_id: input.activity.id,
    type: "cancel_reschedule",
    status: "pending_operator",
    channel: "system",
    summary: `${input.activity.name} ${when} cancelled (${input.reason}). ${seats} guests in ${groups.length} groups: ${plan}.`,
    amount_at_stake_inr: input.activity.price_inr != null ? input.activity.price_inr * seats : 0,
    promise: "Offer each group the next open slot, or a refund request if they prefer",
    actor: input.actor,
  });

  await store.updateHolds(groups.map((g) => g.hold_id).filter(Boolean), { status: "released" });
  for (const m of moves) {
    if (m.to) await store.insertHold({ slot_id: m.to.slot_id, ticket_id: ticket.id, seats: m.group.seats, status: "requested" });
  }
  await store.insertTicketEvents([
    { ticket_id: ticket.id, actor: input.actor, event: "slot_cancelled", detail: { slot_id: cancelled.id, reason: input.reason, moves: moves.map((m) => ({ seats: m.group.seats, customer_id: m.group.customer_id, to: m.to?.slot_id ?? null })) } },
  ]);
  return { ticket, moves };
}
