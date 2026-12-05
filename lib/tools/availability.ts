import type { Activity, Blackout, Reason, Slot } from "./types";

/**
 * check_availability (brief 7.4, step 5). Pure code.
 * Seats left = capacity − held. Considers slot status, blackout periods and minimum group size.
 */

export type SlotView = {
  slot_id: string;
  date: string; // YYYY-MM-DD (IST)
  time: string; // HH:MM (IST)
  seats_left: number;
  status: string;
  cancel_reason?: string | null;
};

export type Availability = {
  activity_id: string;
  date: string | null;
  seats_requested: number | null;
  bookable: boolean;
  /** Slots on the requested date with enough seats. */
  open: SlotView[];
  /** Slots on the requested date that are full, too small or cancelled. */
  unavailable: SlotView[];
  /** Next open slots on later dates (or other times) when the requested date does not work. */
  alternatives: SlotView[];
  blackout: (Blackout & { needs_confirmation: boolean }) | null;
  below_min_group: { min: number; requested: number } | null;
  reasons: Reason[];
};

export const slotDate = (iso: string) => iso.slice(0, 10);
export const slotTime = (iso: string) => iso.slice(11, 16);

export function viewSlot(s: Slot): SlotView {
  return {
    slot_id: s.id,
    date: slotDate(s.starts_at),
    time: slotTime(s.starts_at),
    seats_left: Math.max(0, s.capacity - s.held),
    status: s.status === "open" && s.held >= s.capacity ? "full" : s.status,
    cancel_reason: s.cancel_reason ?? null,
  };
}

/** The blackout period covering a date (YYYY-MM-DD), if any. Recurring periods use month-day only. */
export function blackoutFor(activity: Activity, date: string): (Blackout & { needs_confirmation: boolean }) | null {
  const md = date.slice(5); // MM-DD
  for (const b of activity.blackout_periods ?? []) {
    const inRange = b.from <= b.to ? md >= b.from && md <= b.to : md >= b.from || md <= b.to;
    if (b.recurring && inRange) return { ...b, needs_confirmation: b.status !== "confirmed" };
  }
  return null;
}

export function minGroupSize(activity: Activity): number | null {
  return activity.rules?.min_group_size ?? activity.min_group_size ?? null;
}

export function checkAvailability(
  activity: Activity,
  slots: Slot[],
  opts: { date?: string | null; seats?: number | null; today: string; alternatives?: number },
): Availability {
  const seats = opts.seats ?? null;
  const date = opts.date ?? null;
  const out: Availability = {
    activity_id: activity.id,
    date,
    seats_requested: seats,
    bookable: activity.bookable !== false,
    open: [],
    unavailable: [],
    alternatives: [],
    blackout: null,
    below_min_group: null,
    reasons: [],
  };

  if (activity.bookable === false) {
    out.reasons.push({ code: "not_bookable", message: "No booking is needed for this activity." });
    return out;
  }

  const min = minGroupSize(activity);
  if (min != null && seats != null && seats < min) {
    out.below_min_group = { min, requested: seats };
    out.reasons.push({ code: "below_min_group", message: `Minimum group size is ${min}.`, limit: min, value: seats });
  }

  if (date) {
    out.blackout = blackoutFor(activity, date);
    if (out.blackout) {
      out.reasons.push({
        code: "blackout",
        message: `${out.blackout.reason} (${out.blackout.from} to ${out.blackout.to}).${
          out.blackout.needs_confirmation ? " The operator must confirm each year." : ""
        }`,
      });
    }
  }

  const fits = (v: SlotView) => v.status === "open" && v.seats_left >= (seats ?? 1);
  const mine = slots
    .filter((s) => s.activity_id === activity.id)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .map(viewSlot);

  if (date && !out.blackout) {
    for (const v of mine.filter((v) => v.date === date)) (fits(v) ? out.open : out.unavailable).push(v);
  } else if (date && out.blackout) {
    out.unavailable.push(...mine.filter((v) => v.date === date));
  }

  if (!date || out.open.length === 0) {
    const from = date && date > opts.today ? date : opts.today;
    out.alternatives = mine
      .filter((v) => v.date >= from && v.date !== date && fits(v) && !blackoutFor(activity, v.date))
      .slice(0, opts.alternatives ?? 4);
  }
  return out;
}

/**
 * How many units (seats, camels, boats, vehicles) a group needs. null = unknown, the operator
 * confirms (e.g. how many people fit in one vehicle is not in the data).
 */
export function unitsNeeded(activity: Activity, groupSize: number, camels?: number | null): number | null {
  switch (activity.price_unit) {
    case "per_person":
    case "per_rider":
    case "free":
      return groupSize;
    case "per_camel":
      return camels ?? null;
    default:
      return null;
  }
}
