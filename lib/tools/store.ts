import type { Slot } from "./types";

/**
 * The database operations the ticket, hold, memory and reschedule tools need.
 * `lib/tools/supabaseStore.ts` implements it with the service role; tests use `MemoryStore`.
 * Every method is scoped by operator or customer by its caller.
 */

export type TicketType = "enquiry" | "booking_request" | "group_change" | "cancel_reschedule" | "safety" | "complaint";
export type TicketStatus = "ai_resolved" | "pending_operator" | "needs_human" | "closed";

export type TicketRow = {
  id: string;
  operator_id: string;
  customer_id: string | null;
  conversation_id: string | null;
  activity_id: string | null;
  type: TicketType;
  status: TicketStatus;
  channel: "voice" | "text" | "system" | null;
  summary: string;
  amount_at_stake_inr: number;
  due_note: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

export type TicketEvent = {
  ticket_id: string;
  actor: "ai" | "operator" | "system";
  event: string;
  detail: Record<string, unknown>;
};

export type HoldRow = {
  id: string;
  slot_id: string;
  ticket_id: string;
  seats: number;
  status: "requested" | "confirmed" | "released";
};

export type MemoryEvent = {
  customer_id: string;
  operator_id: string;
  field: string;
  old_value: unknown;
  new_value: unknown;
  source_message_id: string | null;
};

export type ConversationRow = {
  id: string;
  customer_id: string;
  operator_id: string;
  channel: "voice" | "text";
  out_of_scope_streak: number;
};

export type MessageRow = {
  conversation_id: string;
  role: "customer" | "ai" | "system";
  content: string;
  input_mode: "voice" | "text" | null;
  tool_calls: Record<string, unknown> | null;
};

export interface Store {
  findOpenTicket(q: {
    operator_id: string;
    conversation_id?: string | null;
    customer_id?: string | null;
    activity_id?: string | null;
  }): Promise<TicketRow | null>;
  insertTicket(row: Omit<TicketRow, "id" | "created_at" | "updated_at" | "resolved_at">): Promise<TicketRow>;
  updateTicket(id: string, patch: Partial<TicketRow>): Promise<TicketRow>;
  insertTicketEvents(events: TicketEvent[]): Promise<void>;

  insertHold(row: Omit<HoldRow, "id">): Promise<HoldRow>;
  updateHolds(ids: string[], patch: Partial<HoldRow>): Promise<void>;
  holdsForSlot(slotId: string, status: HoldRow["status"]): Promise<(HoldRow & { customer_id: string | null })[]>;
  holdsForTicket(ticketId: string): Promise<HoldRow[]>;

  getMemory(customerId: string, operatorId: string): Promise<Record<string, unknown> | null>;
  saveMemory(customerId: string, operatorId: string, data: Record<string, unknown>): Promise<void>;
  insertMemoryEvents(events: MemoryEvent[]): Promise<void>;

  slotsForActivity(activityId: string): Promise<Slot[]>;
  updateSlot(id: string, patch: Partial<Slot>): Promise<void>;

  getConversation(id: string): Promise<ConversationRow | null>;
  setOutOfScopeStreak(id: string, streak: number): Promise<void>;
  /** Returns the new message id. */
  insertMessage(row: MessageRow): Promise<string>;
}

/** In-memory Store for tests and local experiments. */
export class MemoryStore implements Store {
  tickets: TicketRow[] = [];
  events: TicketEvent[] = [];
  holds: HoldRow[] = [];
  memory = new Map<string, Record<string, unknown>>();
  memoryEvents: MemoryEvent[] = [];
  slots: Slot[] = [];
  conversations: ConversationRow[] = [];
  messages: (MessageRow & { id: string })[] = [];
  private n = 0;
  private now = () => new Date(Date.UTC(2026, 11, 5, 8, 0, this.n++)).toISOString();

  constructor(init?: { slots?: Slot[]; tickets?: TicketRow[]; holds?: HoldRow[]; conversations?: ConversationRow[] }) {
    this.conversations = init?.conversations?.map((c) => ({ ...c })) ?? [];
    this.slots = init?.slots?.map((s) => ({ ...s })) ?? [];
    this.tickets = init?.tickets?.map((t) => ({ ...t })) ?? [];
    this.holds = init?.holds?.map((h) => ({ ...h })) ?? [];
  }

  async findOpenTicket(q: Parameters<Store["findOpenTicket"]>[0]) {
    const open = this.tickets.filter(
      (t) =>
        t.operator_id === q.operator_id &&
        t.status !== "closed" &&
        (q.activity_id === undefined || t.activity_id === q.activity_id) &&
        (q.conversation_id ? t.conversation_id === q.conversation_id : t.customer_id === (q.customer_id ?? null)),
    );
    return open.at(-1) ?? null;
  }
  async insertTicket(row: Parameters<Store["insertTicket"]>[0]) {
    const at = this.now();
    const t: TicketRow = { ...row, id: `t_mem_${this.tickets.length + 1}`, created_at: at, updated_at: at, resolved_at: null };
    this.tickets.push(t);
    return { ...t };
  }
  async updateTicket(id: string, patch: Partial<TicketRow>) {
    const t = this.tickets.find((x) => x.id === id);
    if (!t) throw new Error(`No ticket ${id}`);
    Object.assign(t, patch, { updated_at: this.now() });
    return { ...t };
  }
  async insertTicketEvents(events: TicketEvent[]) {
    this.events.push(...events);
  }
  async insertHold(row: Omit<HoldRow, "id">) {
    const h = { ...row, id: `h_${this.holds.length + 1}` };
    this.holds.push(h);
    return { ...h };
  }
  async updateHolds(ids: string[], patch: Partial<HoldRow>) {
    for (const h of this.holds) if (ids.includes(h.id)) Object.assign(h, patch);
  }
  async holdsForSlot(slotId: string, status: HoldRow["status"]) {
    return this.holds
      .filter((h) => h.slot_id === slotId && h.status === status)
      .map((h) => ({ ...h, customer_id: this.tickets.find((t) => t.id === h.ticket_id)?.customer_id ?? null }));
  }
  async holdsForTicket(ticketId: string) {
    return this.holds.filter((h) => h.ticket_id === ticketId);
  }
  async getMemory(customerId: string, operatorId: string) {
    const m = this.memory.get(`${customerId}|${operatorId}`);
    return m ? structuredClone(m) : null;
  }
  async saveMemory(customerId: string, operatorId: string, data: Record<string, unknown>) {
    this.memory.set(`${customerId}|${operatorId}`, structuredClone(data));
  }
  async insertMemoryEvents(events: MemoryEvent[]) {
    this.memoryEvents.push(...events);
  }
  async slotsForActivity(activityId: string) {
    return this.slots.filter((s) => s.activity_id === activityId).map((s) => ({ ...s }));
  }
  async updateSlot(id: string, patch: Partial<Slot>) {
    const s = this.slots.find((x) => x.id === id);
    if (s) Object.assign(s, patch);
  }
  async getConversation(id: string) {
    const c = this.conversations.find((x) => x.id === id);
    return c ? { ...c } : null;
  }
  async setOutOfScopeStreak(id: string, streak: number) {
    const c = this.conversations.find((x) => x.id === id);
    if (c) c.out_of_scope_streak = streak;
  }
  async insertMessage(row: MessageRow) {
    const id = `m_${this.messages.length + 1}`;
    this.messages.push({ ...row, id });
    return id;
  }
}
