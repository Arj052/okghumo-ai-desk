import type { MemoryEvent, Store } from "./store";

/**
 * update_memory (brief 7.5 "Memory"). Booking-related facts only; latest statement wins.
 * Each changed field writes a memory_events row ("changed from 6 to 9 people at 1:10 pm").
 * Memory is per customer per operator and never leaks between operators.
 */

/** Fields the AI may remember. Anything else (birthdays, trivia) is dropped. */
export const MEMORY_FIELDS = [
  "activity_id",
  "date",
  "time_preference",
  "group_size",
  "group",
  "language",
  "constraints",
  "notes",
  "open_tickets",
] as const;
export type MemoryField = (typeof MEMORY_FIELDS)[number];
export type MemoryPatch = Partial<Record<MemoryField, unknown>>;

const LIST_FIELDS = new Set<MemoryField>(["notes", "constraints", "open_tickets"]);

export type MemoryChange = { field: MemoryField; from: unknown; to: unknown };

export async function updateMemory(
  store: Store,
  input: { customer_id: string; operator_id: string; patch: MemoryPatch; source_message_id?: string | null },
): Promise<{ data: Record<string, unknown>; changes: MemoryChange[] }> {
  const current = (await store.getMemory(input.customer_id, input.operator_id)) ?? {};
  const next: Record<string, unknown> = { ...current };
  const changes: MemoryChange[] = [];

  for (const field of MEMORY_FIELDS) {
    if (!(field in input.patch)) continue;
    let value = input.patch[field];
    if (value === undefined || value === null || value === "") continue; // unknown never overwrites a known fact
    if (LIST_FIELDS.has(field)) {
      const before = Array.isArray(current[field]) ? (current[field] as unknown[]) : [];
      const add = (Array.isArray(value) ? value : [value]).filter((v) => !before.some((b) => same(b, v)));
      if (!add.length) continue;
      value = [...before, ...add];
    }
    if (same(current[field], value)) continue;
    changes.push({ field, from: current[field] ?? null, to: value });
    next[field] = value;
  }

  if (changes.length) {
    await store.saveMemory(input.customer_id, input.operator_id, next);
    const events: MemoryEvent[] = changes.map((c) => ({
      customer_id: input.customer_id,
      operator_id: input.operator_id,
      field: c.field,
      old_value: c.from,
      new_value: c.to,
      source_message_id: input.source_message_id ?? null,
    }));
    await store.insertMemoryEvents(events);
  }
  return { data: next, changes };
}

function same(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}
