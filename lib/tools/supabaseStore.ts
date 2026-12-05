import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ConversationRow, HoldRow, MemoryEvent, MessageRow, Store, TicketEvent, TicketRow } from "./store";
import type { Slot } from "./types";

/**
 * Store backed by Supabase with the service role (bypasses RLS).
 * Callers scope every call by operator_id / customer_id, as the Store interface says.
 */

const TICKET_COLS =
  "id, operator_id, customer_id, conversation_id, activity_id, type, status, channel, summary, amount_at_stake_inr, due_note, created_at, updated_at, resolved_at";
const SLOT_COLS = "id, activity_id, starts_at, capacity, held, status, cancel_reason";

/** Postgres returns timestamptz in UTC; the tools read dates and times as India local time (+05:30). */
export function toIst(iso: string): string {
  const ms = new Date(iso).getTime() + 330 * 60_000;
  return new Date(ms).toISOString().slice(0, 19) + "+05:30";
}

function check<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

export class SupabaseStore implements Store {
  constructor(private db: SupabaseClient = createAdminClient()) {}

  async findOpenTicket(q: Parameters<Store["findOpenTicket"]>[0]) {
    let query = this.db.from("tickets").select(TICKET_COLS).eq("operator_id", q.operator_id).neq("status", "closed");
    if (q.activity_id !== undefined) query = q.activity_id === null ? query.is("activity_id", null) : query.eq("activity_id", q.activity_id);
    if (q.conversation_id) query = query.eq("conversation_id", q.conversation_id);
    else query = q.customer_id ? query.eq("customer_id", q.customer_id) : query.is("customer_id", null);
    const rows = check(await query.order("created_at", { ascending: false }).limit(1), "findOpenTicket");
    return (rows?.[0] as TicketRow | undefined) ?? null;
  }

  async insertTicket(row: Parameters<Store["insertTicket"]>[0]) {
    return check(await this.db.from("tickets").insert(row).select(TICKET_COLS).single(), "insertTicket") as TicketRow;
  }

  async updateTicket(id: string, patch: Partial<TicketRow>) {
    const { id: _id, created_at: _c, ...rest } = patch;
    void _id;
    void _c;
    const res = await this.db
      .from("tickets")
      .update({ ...rest, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select(TICKET_COLS)
      .single();
    return check(res, "updateTicket") as TicketRow;
  }

  async insertTicketEvents(events: TicketEvent[]) {
    if (!events.length) return;
    check(await this.db.from("ticket_events").insert(events), "insertTicketEvents");
  }

  async insertHold(row: Omit<HoldRow, "id">) {
    return check(await this.db.from("slot_holds").insert(row).select("id, slot_id, ticket_id, seats, status").single(), "insertHold") as HoldRow;
  }

  async updateHolds(ids: string[], patch: Partial<HoldRow>) {
    if (!ids.length) return;
    const { id: _id, ...rest } = patch;
    void _id;
    check(await this.db.from("slot_holds").update({ ...rest, updated_at: new Date().toISOString() }).in("id", ids), "updateHolds");
  }

  async holdsForSlot(slotId: string, status: HoldRow["status"]) {
    const rows = check(
      await this.db.from("slot_holds").select("id, slot_id, ticket_id, seats, status, tickets(customer_id)").eq("slot_id", slotId).eq("status", status),
      "holdsForSlot",
    ) as unknown as (HoldRow & { tickets: { customer_id: string | null } | null })[];
    return rows.map(({ tickets, ...h }) => ({ ...h, customer_id: tickets?.customer_id ?? null }));
  }

  async holdsForTicket(ticketId: string) {
    return check(await this.db.from("slot_holds").select("id, slot_id, ticket_id, seats, status").eq("ticket_id", ticketId), "holdsForTicket") as HoldRow[];
  }

  async getMemory(customerId: string, operatorId: string) {
    const row = check(
      await this.db.from("customer_memory").select("data").eq("customer_id", customerId).eq("operator_id", operatorId).maybeSingle(),
      "getMemory",
    ) as { data: Record<string, unknown> } | null;
    return row?.data ?? null;
  }

  async saveMemory(customerId: string, operatorId: string, data: Record<string, unknown>) {
    check(
      await this.db
        .from("customer_memory")
        .upsert({ customer_id: customerId, operator_id: operatorId, data, updated_at: new Date().toISOString() }, { onConflict: "customer_id,operator_id" }),
      "saveMemory",
    );
  }

  async insertMemoryEvents(events: MemoryEvent[]) {
    if (!events.length) return;
    check(await this.db.from("memory_events").insert(events), "insertMemoryEvents");
  }

  async slotsForActivity(activityId: string) {
    const rows = check(await this.db.from("slots").select(SLOT_COLS).eq("activity_id", activityId).order("starts_at"), "slotsForActivity") as Slot[];
    return rows.map((s) => ({ ...s, starts_at: toIst(s.starts_at) }));
  }

  async updateSlot(id: string, patch: Partial<Slot>) {
    const { id: _id, ...rest } = patch;
    void _id;
    check(await this.db.from("slots").update({ ...rest, updated_at: new Date().toISOString() }).eq("id", id), "updateSlot");
  }

  async getConversation(id: string) {
    const row = check(
      await this.db.from("conversations").select("id, customer_id, operator_id, channel, out_of_scope_streak").eq("id", id).maybeSingle(),
      "getConversation",
    );
    return (row as ConversationRow | null) ?? null;
  }

  async setOutOfScopeStreak(id: string, streak: number) {
    check(await this.db.from("conversations").update({ out_of_scope_streak: streak, updated_at: new Date().toISOString() }).eq("id", id), "setOutOfScopeStreak");
  }

  async insertMessage(row: MessageRow) {
    const res = check(await this.db.from("messages").insert(row).select("id").single(), "insertMessage") as { id: string };
    return res.id;
  }
}
