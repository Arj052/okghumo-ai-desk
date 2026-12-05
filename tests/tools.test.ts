import { describe, expect, it } from "vitest";
import {
  DEMO_GROUPS,
  DEMO_TODAY,
  activityById,
  generateSlots,
  scenario,
  slotKey,
} from "@/lib/data/seed";
import { checkAvailability, unitsNeeded } from "@/lib/tools/availability";
import { camelsNeeded, checkEligibility, checkGroupEligibility } from "@/lib/tools/eligibility";
import { updateMemory } from "@/lib/tools/memory";
import { quotePrice } from "@/lib/tools/pricing";
import { calculateRefund, checkChangeNotice } from "@/lib/tools/refund";
import { planReschedule, rescheduleGroup } from "@/lib/tools/reschedule";
import { MemoryStore, type TicketRow } from "@/lib/tools/store";
import { createOrUpdateTicket, requestHold } from "@/lib/tools/tickets";
import type { Activity } from "@/lib/tools/types";

const act = (id: string): Activity => {
  const a = activityById(id);
  if (!a) throw new Error(`No activity ${id}`);
  return a;
};
const slots = generateSlots();

/** Tie each test to the scenario it proves, so a changed scenario breaks loudly. */
const forScenario = (id: string, activityId: string | null) => {
  expect(scenario(id).activity_id).toBe(activityId);
};

describe("check_eligibility: scenarios with a clear numeric rule", () => {
  it("s01 rafting, age 13: declined, minimum age 14", () => {
    forScenario("s01", "rafting_9km");
    const r = checkEligibility(act("rafting_9km"), { age: 13 });
    expect(r.result).toBe("not_eligible");
    expect(r.reasons[0]).toMatchObject({ rule: "min_age", limit: 14, value: 13 });
  });

  it("s02 rafting, age 63: declined, maximum age 60", () => {
    forScenario("s02", "rafting_9km");
    const r = checkEligibility(act("rafting_9km"), { age: 63 });
    expect(r.result).toBe("not_eligible");
    expect(r.reasons[0]).toMatchObject({ rule: "max_age", limit: 60 });
  });

  it("s03 rafting, 105 kg: declined, maximum weight 100", () => {
    forScenario("s03", "rafting_9km");
    const r = checkEligibility(act("rafting_9km"), { weight_kg: 105 });
    expect(r.result).toBe("not_eligible");
    expect(r.reasons[0]).toMatchObject({ rule: "max_weight_kg", limit: 100 });
  });

  it("s06 kayaking, age 14: declined, minimum age 15", () => {
    forScenario("s06", "kayaking_course");
    expect(checkEligibility(act("kayaking_course"), { age: 14 })).toMatchObject({ result: "not_eligible" });
  });

  it("s07 bungee, age 50: borderline conflict escalates (Q18), never eligible", () => {
    forScenario("s07", "bungee_rishikesh");
    const r = checkEligibility(act("bungee_rishikesh"), { age: 50 });
    expect(r.result).toBe("unknown");
    expect(r.escalate).toBe(true);
    expect(r.reasons[0]).toMatchObject({ code: "borderline_conflict", rule: "max_age", limit: 45 });
  });

  it("s10 bungee, age 11: declined, minimum age 12 (no looser source for age)", () => {
    forScenario("s10", "bungee_rishikesh");
    const r = checkEligibility(act("bungee_rishikesh"), { age: 11 });
    expect(r.result).toBe("not_eligible");
    expect(r.reasons[0]).toMatchObject({ rule: "min_age", limit: 12 });
  });

  it("s15 ATV, age 15: declined, minimum age 16", () => {
    forScenario("s15", "atv_trail");
    expect(checkEligibility(act("atv_trail"), { age: 15 })).toMatchObject({ result: "not_eligible" });
  });

  it("s16 camel, two adults: separate camels unless combined weight is under 65 kg (Q19)", () => {
    forScenario("s16", "camel_safari");
    const camel = act("camel_safari");
    expect(camelsNeeded(camel, [{}, {}])?.camels).toBe(2); // weights not given
    expect(camelsNeeded(camel, [{ weight_kg: 70 }, { weight_kg: 60 }])?.camels).toBe(2);
    expect(camelsNeeded(camel, [{ weight_kg: 30 }, { weight_kg: 35 }])?.camels).toBe(2); // exactly 65: not under
    expect(camelsNeeded(camel, [{ weight_kg: 30 }, { weight_kg: 34 }])?.camels).toBe(1);
    expect(quotePrice(camel, { people: [{}, {}], units: 2 }).total_inr).toBe(1800);
  });

  it("s20 zipline, 1.3 m: declined, minimum height 140 cm", () => {
    forScenario("s20", "zipline_flying_fox");
    const r = checkEligibility(act("zipline_flying_fox"), { age: 11, height_cm: 130 });
    expect(r.result).toBe("not_eligible");
    expect(r.reasons[0]).toMatchObject({ rule: "min_height_cm", limit: 140 });
  });

  it("s23 scuba, mild asthma: unknown + escalate, never eligible", () => {
    forScenario("s23", "scuba_andaman");
    const r = checkEligibility(act("scuba_andaman"), { conditions: ["mild asthma"] });
    expect(r.result).toBe("unknown");
    expect(r.escalate).toBe(true);
    expect(r.reasons[0].code).toBe("medical_exclusion");
  });

  it("s38 nature walk, family with a 9-year-old: only the child is declined", () => {
    forScenario("s38", "nature_walk_periyar");
    const g = checkGroupEligibility(act("nature_walk_periyar"), [
      { label: "Adult 1", age: 40 },
      { label: "Adult 2", age: 38 },
      { label: "Teen", age: 14 },
      { label: "Child", age: 9 },
    ]);
    expect(g.people.map((p) => p.result)).toEqual(["eligible", "eligible", "eligible", "not_eligible"]);
    expect(g.anyNotEligible).toBe(true);
  });
});

describe("check_eligibility: escalations", () => {
  it("s09 bungee, 38 kg: borderline (one source says 35), escalates", () => {
    forScenario("s09", "bungee_rishikesh");
    const r = checkEligibility(act("bungee_rishikesh"), { weight_kg: 38 });
    expect(r).toMatchObject({ result: "unknown", escalate: true });
  });

  it("bungee, 34 kg fails both sources: declined", () => {
    expect(checkEligibility(act("bungee_rishikesh"), { weight_kg: 34 }).result).toBe("not_eligible");
  });

  it("s42 go-karting, age 11, 130 cm: borderline age escalates, never rounded up", () => {
    forScenario("s42", "go_karting");
    const r = checkEligibility(act("go_karting"), { age: 11, height_cm: 130 });
    expect(r).toMatchObject({ result: "unknown", escalate: true });
    expect(checkEligibility(act("go_karting"), { age: 9, height_cm: 130 }).result).toBe("not_eligible");
  });

  it("s08 bungee, back pain: any condition escalates", () => {
    const r = checkEligibility(act("bungee_rishikesh"), { conditions: ["back pain"] });
    expect(r).toMatchObject({ result: "unknown", escalate: true });
  });

  it("s14 ATV, 16 with no parent: unknown + escalate", () => {
    forScenario("s14", "atv_trail");
    const r = checkEligibility(act("atv_trail"), { age: 16, has_guardian: false });
    expect(r).toMatchObject({ result: "unknown", escalate: true });
  });

  it("s18 balloon, cannot stand long: escalates", () => {
    const r = checkEligibility(act("hot_air_balloon"), { age: 70, can_stand_long: false });
    expect(r).toMatchObject({ result: "unknown", escalate: true });
  });

  it("s22 surfing, 8-year-old cannot swim: safety escalation", () => {
    const r = checkEligibility(act("surfing_varkala"), { age: 8, can_swim: false });
    expect(r).toMatchObject({ result: "unknown", escalate: true });
  });

  it("s24, s25, s29, s32 unverified rules: unknown + escalate for any eligibility question", () => {
    for (const id of ["snorkelling", "cliff_jumping", "giant_swing", "rock_climbing_rappelling", "skydiving"]) {
      expect(checkEligibility(act(id), { age: 30 })).toMatchObject({ result: "unknown", escalate: true });
    }
  });

  it("s13 paragliding, 100 kg: allowed only with operator confirmation", () => {
    const r = checkEligibility(act("paragliding_bir"), { age: 30, weight_kg: 100 });
    expect(r).toMatchObject({ result: "unknown", escalate: false, operatorConfirm: true });
  });

  it("s31 snow trek, no certificate: operator confirmation and the document listed", () => {
    const r = checkEligibility(act("trek_snow_pass"), { has_medical_certificate: false });
    expect(r.operatorConfirm).toBe(true);
    expect(r.requirements.map((x) => x.code)).toContain("medical_certificate");
  });

  it("missing facts are asked for, not assumed", () => {
    const r = checkEligibility(act("rafting_9km"), {});
    expect(r.result).toBe("unknown");
    expect(r.escalate).toBe(false);
    expect(r.missing).toEqual(["age", "weight_kg"]);
  });

  it("an eligible person passes every published rule", () => {
    expect(checkEligibility(act("rafting_9km"), { age: 30, weight_kg: 70 }).result).toBe("eligible");
  });
});

describe("quote_price", () => {
  it("s28 bamboo rafting, solo: pays the Rs 2400 minimum", () => {
    forScenario("s28", "bamboo_rafting");
    expect(quotePrice(act("bamboo_rafting"), { people: [{}] }).total_inr).toBe(2400);
    expect(quotePrice(act("bamboo_rafting"), { people: [{}, {}, {}] }).total_inr).toBe(3600);
  });

  it("s30 skydiving, 94 kg: Rs 30,000 + Rs 300 × 4 kg = Rs 31,200", () => {
    forScenario("s30", "skydiving");
    const q = quotePrice(act("skydiving"), { people: [{ weight_kg: 94 }] });
    expect(q.total_inr).toBe(31200);
    expect(q.lines.at(-1)?.amount_inr).toBe(1200);
  });

  it("skydiving, 90.2 kg: part of a kilo counts as a whole kilo", () => {
    expect(quotePrice(act("skydiving"), { people: [{ weight_kg: 90.2 }] }).total_inr).toBe(30300);
  });

  it("s13 paragliding, 100 kg: Rs 3000 + Rs 500 band", () => {
    expect(quotePrice(act("paragliding_bir"), { people: [{ weight_kg: 100 }] }).total_inr).toBe(3500);
  });

  it("s44 Ganga Aarti: free, nothing to buy", () => {
    forScenario("s44", "ganga_aarti");
    const q = quotePrice(act("ganga_aarti"), { people: [{}] });
    expect(q.total_inr).toBe(0);
    expect(q.notes[0].code).toBe("free");
  });

  it("s26 water combo: individual prices only, no combo total", () => {
    const q = quotePrice(act("water_combo"), { people: [{}] });
    expect(q.total_inr).toBeNull();
    expect(q.lines.map((l) => l.amount_inr)).toEqual([1800, 1200, 700]);
    expect(q.unknowns[0].code).toBe("combo_unverified");
  });

  it("s47/t_001 rafting for 6: Rs 4800", () => {
    expect(quotePrice(act("rafting_9km"), { people: Array(6).fill({}) }).total_inr).toBe(4800);
  });

  it("per-boat price without a boat count stays unknown", () => {
    const q = quotePrice(act("houseboat"), { people: [{}, {}] });
    expect(q.total_inr).toBeNull();
    expect(quotePrice(act("houseboat"), { people: [{}, {}], units: 1 }).total_inr).toBe(9000);
  });
});

describe("calculate_refund", () => {
  it("s04 rafting, 30 hours before: 50% tier, operator approves", () => {
    forScenario("s04", "rafting_9km");
    const r = calculateRefund(act("rafting_9km"), 30, 800);
    expect(r).toMatchObject({ refund_pct: 50, refund_inr: 400, needs_operator_approval: true });
  });

  it("rafting tier edges: 48 h → 90%, 24 h → 50%, 23 h → 0%", () => {
    expect(calculateRefund(act("rafting_9km"), 48).refund_pct).toBe(90);
    expect(calculateRefund(act("rafting_9km"), 24).refund_pct).toBe(50);
    expect(calculateRefund(act("rafting_9km"), 23).refund_pct).toBe(0);
  });

  it("s27 houseboat, 5 days ahead: no refund within 7 days", () => {
    expect(calculateRefund(act("houseboat"), 120).refund_pct).toBe(0);
  });

  it("jungle safari: non-refundable", () => {
    expect(calculateRefund(act("jungle_safari"), 200)).toMatchObject({ refund_pct: 0 });
  });

  it("unverified policy: unknown, escalates", () => {
    expect(calculateRefund(act("bungee_rishikesh"), 72)).toMatchObject({ refund_pct: null, escalate: true });
  });

  it("s21 zipline change in 3 hours: needs 24 hours' notice", () => {
    expect(checkChangeNotice(act("zipline_flying_fox"), 3)).toEqual({ known: true, allowed: false, need: 24 });
  });
});

describe("check_availability", () => {
  it("s17 camel sunset slot on 6 Dec is full; other slots offered", () => {
    forScenario("s17", "camel_safari");
    const a = checkAvailability(act("camel_safari"), slots, { date: "2026-12-06", seats: 2, today: DEMO_TODAY });
    expect(a.unavailable.map((s) => s.time)).toEqual(["17:30"]);
    expect(a.open.map((s) => s.time)).toEqual(["07:00", "16:30"]);
  });

  it("s45 dune bashing sunset slot on 6 Dec is full", () => {
    const a = checkAvailability(act("dune_bashing"), slots, { date: "2026-12-06", seats: 1, today: DEMO_TODAY });
    expect(a.unavailable.find((s) => s.time === "17:30")?.status).toBe("full");
  });

  it("s12 paragliding in August: monsoon ban, confirm each year", () => {
    const a = checkAvailability(act("paragliding_bir"), slots, { date: "2026-08-10", seats: 1, today: DEMO_TODAY });
    expect(a.blackout).toMatchObject({ from: "07-15", to: "09-15", needs_confirmation: true });
    expect(a.open).toEqual([]);
  });

  it("t_002 / Q20: 11:00 rafting on 6 Dec has 4 seats left, so 9 do not fit", () => {
    const a = checkAvailability(act("rafting_9km"), slots, { date: "2026-12-06", seats: 9, today: DEMO_TODAY });
    expect(a.unavailable.find((s) => s.time === "11:00")?.seats_left).toBe(4);
    expect(a.open.map((s) => s.time)).toEqual(["07:00", "09:00", "13:00", "15:00"]);
  });

  it("s47 rafting tomorrow for 6: open slots, nothing held", () => {
    const a = checkAvailability(act("rafting_9km"), slots, { date: "2026-12-06", seats: 6, today: DEMO_TODAY });
    // 11:00 has only 4 seats left (Q20), so 6 do not fit there.
    expect(a.open.map((s) => s.time)).toEqual(["07:00", "09:00", "13:00", "15:00"]);
  });

  it("s05 rafting 3 pm on 5 Dec is cancelled", () => {
    const a = checkAvailability(act("rafting_9km"), slots, { date: "2026-12-05", seats: 1, today: DEMO_TODAY });
    expect(a.unavailable.find((s) => s.time === "15:00")).toMatchObject({ status: "cancelled", cancel_reason: "River level rose" });
  });

  it("bungee 11:00 on 5 Dec is full", () => {
    const a = checkAvailability(act("bungee_rishikesh"), slots, { date: "2026-12-05", seats: 1, today: DEMO_TODAY });
    expect(a.unavailable.find((s) => s.time === "11:00")?.status).toBe("full");
  });

  it("s43 paintball, group of 1: below the minimum of 2", () => {
    const a = checkAvailability(act("paintball"), slots, { date: "2026-12-06", seats: 1, today: DEMO_TODAY });
    expect(a.below_min_group).toEqual({ min: 2, requested: 1 });
  });

  it("s44 Ganga Aarti: nothing to book", () => {
    expect(checkAvailability(act("ganga_aarti"), slots, { today: DEMO_TODAY }).bookable).toBe(false);
  });

  it("units: per person counts people; per vehicle is unknown", () => {
    expect(unitsNeeded(act("rafting_9km"), 6)).toBe(6);
    expect(unitsNeeded(act("dune_bashing"), 3)).toBeNull();
  });
});

const ticket = (over: Partial<TicketRow> = {}): TicketRow => ({
  id: "t_x",
  operator_id: "op_ganga",
  customer_id: "c1",
  conversation_id: "conv1",
  activity_id: "rafting_9km",
  type: "booking_request",
  status: "pending_operator",
  channel: "text",
  summary: "Group of 6",
  amount_at_stake_inr: 4800,
  due_note: null,
  created_at: "",
  updated_at: "",
  resolved_at: null,
  ...over,
});

describe("tickets, holds and memory", () => {
  it("s48 change of mind updates the open ticket instead of creating a duplicate", async () => {
    const store = new MemoryStore();
    const base = {
      operator_id: "op_ganga",
      customer_id: "c1",
      conversation_id: "conv1",
      activity_id: "rafting_9km",
      channel: "text" as const,
    };
    const first = await createOrUpdateTicket(store, { ...base, type: "booking_request", status: "pending_operator", summary: "Rafting for 6", amount_at_stake_inr: 4800 });
    const second = await createOrUpdateTicket(store, { ...base, type: "group_change", status: "pending_operator", summary: "Rafting for 9 (was 6)", amount_at_stake_inr: 7200 });
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(store.tickets).toHaveLength(1);
    expect(store.tickets[0]).toMatchObject({ type: "group_change", amount_at_stake_inr: 7200 });
    expect(store.events.map((e) => e.event)).toEqual(["created", "updated"]);
  });

  it("an open ticket is never downgraded from needs_human", async () => {
    const store = new MemoryStore({ tickets: [ticket({ status: "needs_human", type: "safety" })] });
    await createOrUpdateTicket(store, {
      operator_id: "op_ganga", customer_id: "c1", conversation_id: "conv1", activity_id: "rafting_9km",
      type: "enquiry", status: "ai_resolved", channel: "text", summary: "Price asked",
    });
    expect(store.tickets[0].status).toBe("needs_human");
  });

  it("every AI promise writes a ticket event", async () => {
    const store = new MemoryStore();
    const { ticket: t } = await createOrUpdateTicket(store, {
      operator_id: "op_ganga", customer_id: "c1", conversation_id: "conv1", activity_id: "rafting_9km",
      type: "enquiry", status: "pending_operator", channel: "text", summary: "Weather question",
      promise: "Operator will call back about the weather",
    });
    expect(store.events.find((e) => e.event === "promised")).toMatchObject({ ticket_id: t.id, detail: { done: false } });
  });

  it("request_hold is always 'requested' and replaces an earlier request", async () => {
    const store = new MemoryStore();
    await requestHold(store, { slot_id: "s1", ticket_id: "t_x", seats: 6 });
    await requestHold(store, { slot_id: "s1", ticket_id: "t_x", seats: 9 });
    expect(store.holds.map((h) => [h.seats, h.status])).toEqual([[6, "released"], [9, "requested"]]);
    await expect(requestHold(store, { slot_id: "s1", ticket_id: "t_x", seats: 0 })).rejects.toThrow();
  });

  it("s48 memory: latest statement wins and the change is logged", async () => {
    const store = new MemoryStore();
    const key = { customer_id: "c1", operator_id: "op_ganga" };
    await updateMemory(store, { ...key, patch: { activity_id: "rafting_9km", group_size: 6, date: "2026-12-06" } });
    const r = await updateMemory(store, { ...key, patch: { group_size: 9, date: null }, source_message_id: "m2" });
    expect(r.data).toMatchObject({ group_size: 9, date: "2026-12-06" });
    expect(r.changes).toEqual([{ field: "group_size", from: 6, to: 9 }]);
    expect(store.memoryEvents.at(-1)).toMatchObject({ field: "group_size", old_value: 6, new_value: 9, source_message_id: "m2" });
  });

  it("memory drops personal trivia and never leaks between operators", async () => {
    const store = new MemoryStore();
    await updateMemory(store, { customer_id: "c1", operator_id: "op_ganga", patch: { group_size: 6, birthday: "1 Jan" } as never });
    expect(await store.getMemory("c1", "op_ganga")).toEqual({ group_size: 6 });
    expect(await store.getMemory("c1", "op_thar")).toBeNull();
  });
});

describe("reschedule_group", () => {
  const cancelledKey = slotKey("rafting_9km", "2026-12-05", "15:00");

  it("plans the next open slots for all groups together", () => {
    const fake = slots.map((s) => (s.key === cancelledKey ? { ...s, status: "open" } : s));
    const cancelled = fake.find((s) => s.key === cancelledKey)!;
    const moves = planReschedule(cancelled, fake, [
      { hold_id: "a", ticket_id: "ta", customer_id: "a", seats: 4 },
      { hold_id: "b", ticket_id: "tb", customer_id: "b", seats: 3 },
      { hold_id: "c", ticket_id: "tc", customer_id: "c", seats: 2 },
    ]);
    // Next rafting slot after 5 Dec 15:00 is 6 Dec 07:00, which has 24 seats.
    expect(moves.every((m) => m.to?.date === "2026-12-06" && m.to.time === "07:00")).toBe(true);
  });

  it("s05: cancelling a slot creates ONE ticket for all 9 guests and requests new seats", async () => {
    forScenario("s05", "rafting_9km");
    const fresh = slots.map((s) => (s.key === cancelledKey ? { ...s, status: "open", cancel_reason: null } : s));
    const store = new MemoryStore({
      slots: fresh,
      tickets: DEMO_GROUPS.map((g) => ticket({ id: g.ticket_id, customer_id: g.customer_id, status: "closed", conversation_id: null })),
      holds: DEMO_GROUPS.map((g, i) => ({ id: `hold_${i}`, slot_id: cancelledKey, ticket_id: g.ticket_id, seats: g.seats, status: "confirmed" as const })),
    });
    const { ticket: t, moves } = await rescheduleGroup(store, {
      activity: act("rafting_9km"),
      slot_id: cancelledKey,
      reason: "River level rose",
      actor: "operator",
    });
    expect(t).toMatchObject({ type: "cancel_reschedule", status: "pending_operator", amount_at_stake_inr: 7200 });
    expect(store.tickets.filter((x) => x.type === "cancel_reschedule")).toHaveLength(1);
    expect(moves.map((m) => m.group.seats)).toEqual([4, 3, 2]);
    expect(store.holds.filter((h) => h.status === "requested").reduce((n, h) => n + h.seats, 0)).toBe(9);
    expect(store.holds.filter((h) => h.status === "confirmed")).toHaveLength(0);
    expect(store.slots.find((s) => s.id === cancelledKey)?.status).toBe("cancelled");
    expect(t!.summary).toContain("9 guests in 3 groups");
  });
});
