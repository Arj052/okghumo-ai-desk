import { checkAvailability, unitsNeeded, type Availability } from "@/lib/tools/availability";
import { camelsNeeded, checkEligibility, checkGroupEligibility, type GroupEligibility } from "@/lib/tools/eligibility";
import type { MemoryPatch } from "@/lib/tools/memory";
import { quotePrice, type Quote } from "@/lib/tools/pricing";
import { calculateRefund, checkChangeNotice, type Refund } from "@/lib/tools/refund";
import type { TicketStatus, TicketType } from "@/lib/tools/store";
import type { Activity, Person, Slot } from "@/lib/tools/types";
import type { Extraction } from "./schema";
import { mentionedActivities } from "./route";

/**
 * Code decides (brief 7.4 step 5, 7.5 "Tickets"): runs the pure tools for one turn and decides the
 * ticket, any seat hold request and the memory update. The composer only phrases `facts`.
 */

export type TicketPlan = {
  type: TicketType;
  status: Exclude<TicketStatus, "closed">;
  summary: string;
  amount_at_stake_inr: number;
  promise: string | null;
};

export type TurnPlan = {
  facts: Record<string, unknown>;
  ticket: TicketPlan | null;
  hold: { slot_id: string; seats: number; label: string } | null;
  memory: MemoryPatch;
  /** The planner needs something from the customer before it can answer (e.g. which activity). */
  needsClarification: boolean;
};

type Signal = { type: TicketType; status: Exclude<TicketStatus, "closed">; why: string; promise?: string };

const RANK = { ai_resolved: 0, pending_operator: 1, needs_human: 2 } as const;

/** Reason codes that make an escalation a safety question (team answer: weight and height borderline = safety). */
const SAFETY_CODES = new Set(["medical_condition", "medical_exclusion", "swimming_required", "must_stand", "no_guardian", "parental_consent", "no_adult"]);

export type PlanContext = {
  extraction: Extraction;
  activity: Activity | null;
  slots: Slot[];
  today: string;
  /** What we already know about this customer for this operator. */
  memory: Record<string, unknown>;
  customerName?: string | null;
  /** The operator's other activities, to suggest one a person who cannot join is eligible for. */
  operatorActivities?: Activity[];
};

export function planTurn(ctx: PlanContext): TurnPlan {
  const { extraction: x, activity: a } = ctx;
  const signals: Signal[] = [];
  const facts: Record<string, unknown> = { today: ctx.today, intent: x.intent };
  const memory = memoryPatch(x);

  const groupSize = x.group_size ?? (x.group.length || null) ?? numberOr(ctx.memory.group_size);
  const date = x.date ?? (typeof ctx.memory.date === "string" ? ctx.memory.date : null);

  if (!a) {
    // No activity named: answer from the operator's list instead of asking back.
    const ops = (ctx.operatorActivities ?? []).filter((o) => o.bookable !== false);
    if (ops.length && (x.intent === "cancellation" || x.policy_topic === "cancellation" || x.hours_before != null)) {
      facts.cancellation_depends_on_activity = ops.filter((o) => o.cancellation && "tiers" in o.cancellation).slice(0, 3).map((o) => ({ name: o.name, cancellation: o.cancellation }));
      facts.note = "Cancellation rules differ by activity; give these and ask which activity they booked.";
      signals.push({ type: "enquiry", status: "ai_resolved", why: "Cancellation rules by activity" });
      return finish(facts, signals, null, memory, ctx, 1);
    }
    // No activity: in-domain questions without data go to the operator; booking questions need one.
    if (x.intent === "other_in_domain" || x.intent === "policy_question") {
      signals.push({ type: "enquiry", status: "pending_operator", why: "Not in the data", promise: "Ask the operator and call the customer back" });
      facts.not_in_data = true;
      return finish(facts, signals, null, memory, ctx, 1);
    }
    if (x.intent === "complaint") {
      signals.push({ type: "complaint", status: "needs_human", why: "Complaint", promise: "The operator will call back about the complaint" });
      return finish(facts, signals, null, memory, ctx, 1);
    }
    if (ops.length && ["price", "availability", "eligibility", "booking_request", "group_change", "discount_request"].includes(x.intent)) {
      facts.activities_we_run_here = ops.map((o) => ({ name: o.name, location: o.location, price_inr: o.price_inr, price_unit: o.price_unit }));
      facts.note = "No single activity was named: name a few of these with their price and ask which one they want.";
      signals.push({ type: "enquiry", status: "ai_resolved", why: "Listed activities" });
      return finish(facts, signals, null, memory, ctx, 1);
    }
    facts.missing = ["activity"];
    return { facts, ticket: null, hold: null, memory, needsClarification: true };
  }

  facts.activity = publicActivity(a);
  const people: Person[] = x.group.length ? x.group.map(toPerson) : [];
  const headcount = Math.max(groupSize ?? 0, people.length) || 1;

  // Eligibility: whenever someone in the group is described, or the customer asks about rules.
  let elig: GroupEligibility | null = null;
  // Brief section 6 / always_human: unverified rules escalate only "when eligibility is asked".
  // A price or availability question that gives an age, weight or height is also asking who can go.
  const described = people.some((p) => p.age != null || p.weight_kg != null || p.height_cm != null);
  const asksWhoCanGo = ["eligibility", "booking_request", "group_change"].includes(x.intent) || (described && a.rules_status === "published" && ["price", "availability"].includes(x.intent));
  if (a.bookable !== false && asksWhoCanGo && (people.length || x.intent === "eligibility")) {
    elig = checkGroupEligibility(a, people.length ? people : [{}]);
    facts.eligibility = elig.people.map((p) => ({ person: p.label, result: p.result, reasons: p.reasons, missing: p.missing, requirements: p.requirements }));
    if (elig.escalate) {
      const reasons = elig.people.flatMap((p) => (p.escalate ? p.reasons : []));
      const safety = reasons.some(
        (r) => SAFETY_CODES.has(r.code) || (r.code === "borderline_conflict" && /weight|height/.test(String(r.rule ?? ""))),
      );
      signals.push({
        type: safety ? "safety" : x.intent === "group_change" ? "group_change" : "enquiry",
        status: "needs_human",
        why: reasons.map((r) => r.message).join(" "),
        promise: "The operator will confirm who can join",
      });
    }
    if (elig.anyNotEligible && ctx.operatorActivities?.length) {
      const blocked = elig.people.map((p, i) => ({ p, person: people[i] ?? {} })).filter(({ p }) => p.result === "not_eligible");
      const options = ctx.operatorActivities.filter(
        (o) => o.id !== a.id && o.bookable !== false && blocked.every(({ person }) => {
            const e = checkEligibility(o, person);
            return e.result !== "not_eligible" && !e.escalate && !e.operatorConfirm;
          }),
      );
      if (options.length) facts.alternatives_for_people_who_cannot_join = options.slice(0, 3).map((o) => ({ id: o.id, name: o.name, price_inr: o.price_inr, price_unit: o.price_unit }));
    }
    if (elig.escalate) {
      // already signalled above
    } else if (elig.operatorConfirm) {
      signals.push({ type: "booking_request", status: "pending_operator", why: "Allowed only with operator confirmation", promise: "Ask the operator to confirm" });
    }
  }

  // Camels: two riders share only under the combined weight limit.
  const camels = people.length ? camelsNeeded(a, people.length ? people : []) : null;
  if (camels) facts.camels = camels;

  let quote: Quote | null = null;
  const wantsPrice = ["price", "booking_request", "discount_request", "availability", "group_change", "eligibility"].includes(x.intent);
  if (wantsPrice) {
    const priced: Person[] = people.length >= headcount ? people : [...people, ...Array.from({ length: headcount - people.length }, () => ({}))];
    quote = quotePrice(a, {
      people: priced,
      units: camels?.camels ?? unitsNeeded(a, headcount, camels?.camels),
      extras: { rental: x.extras.includes("rental"), combo: x.combo_activity_ids.length > 0 || a.price_inr == null },
    });
    facts.quote = quote;
    // A missing price matters when the customer asked for one (combo, rental), not on an availability check.
    if (quote.unknowns.length && (x.intent === "price" || x.intent === "booking_request" || x.extras.includes("rental") || x.combo_activity_ids.length)) {
      signals.push({ type: "enquiry", status: "pending_operator", why: quote.unknowns.map((u) => u.message).join(" "), promise: "Ask the operator for a quote" });
    }
  }

  // Sizes from inventory (mountain biking): a sold-out size gets a waitlist ticket.
  const size = x.extras.find((e) => e.startsWith("bike_size:"))?.split(":")[1];
  if (size && a.inventory?.bike_sizes) {
    const left = a.inventory.bike_sizes[size.toUpperCase()];
    facts.inventory = { size: size.toUpperCase(), left: left ?? null, sizes: a.inventory.bike_sizes };
    if (!left) signals.push({ type: "enquiry", status: "pending_operator", why: `Size ${size.toUpperCase()} sold out: waitlist`, promise: "Add the customer to the waitlist" });
  }

  let avail: Availability | null = null;
  if (["availability", "booking_request", "group_change", "reschedule"].includes(x.intent) || (x.date && x.intent !== "cancellation")) {
    avail = checkAvailability(a, ctx.slots, { date: x.intent === "reschedule" ? (date ?? ctx.today) : date, seats: headcount, today: ctx.today, alternatives: 3 });
    facts.availability = avail;
    if (avail.blackout?.status === "unverified") {
      signals.push({ type: "enquiry", status: "pending_operator", why: `${avail.blackout.reason} (unverified)`, promise: "Ask the operator to confirm the dates" });
    }
    if (a.guide_confirmation_required) {
      signals.push({ type: "booking_request", status: "pending_operator", why: "Needs guide confirmation", promise: "Ask the guide to confirm the slot" });
    }
    if (avail.below_min_group) {
      signals.push({ type: "group_change", status: "pending_operator", why: `Below the minimum group of ${avail.below_min_group.min}`, promise: "Offer to merge, reschedule or cancel" });
    }
  }

  let hold: TurnPlan["hold"] = null;
  let refund: Refund | null = null;

  switch (x.intent) {
    case "booking_request": {
      // Nothing to book: free and open to all (Ganga Aarti), or closed for the season with no slots.
      if (a.bookable === false || (avail?.blackout && !avail.open.length)) break;
      const slot = pickSlot(avail, x.time_preference);
      const exactTime = !x.time_preference || !/\d/.test(x.time_preference) || slot?.time === slotTime(x.time_preference);
      if (slot && !elig?.escalate && !elig?.anyNotEligible) {
        hold = { slot_id: slot.slot_id, seats: headcount, label: `${slot.date} ${slot.time}` };
        facts.hold = { requested: true, slot: slot, seats: headcount, status: "requested, the operator will confirm" };
        if (!exactTime) facts.hold = { ...(facts.hold as object), note: "The time asked for is not an open slot; this is the nearest open one. Say so." };
      }
      signals.push({ type: "booking_request", status: "pending_operator", why: "Booking request", promise: hold ? "Ask the operator to hold the seats" : "Ask the operator about a booking" });
      break;
    }
    case "group_change":
      signals.push({ type: "group_change", status: "pending_operator", why: `Group change to ${headcount}`, promise: "Update the booking for the new group size" });
      if (a.capacity_note || a.group_policy) facts.group_policy = a.capacity_note ?? a.group_policy;
      break;
    case "cancellation": {
      if (typeof x.hours_before === "number") {
        refund = calculateRefund(a, x.hours_before, a.price_inr != null ? a.price_inr * headcount : null);
        facts.refund = refund;
        if (refund.refund_pct === 0 && !refund.escalate) {
          signals.push({ type: "cancel_reschedule", status: "ai_resolved", why: "No refund under the published policy" });
        } else {
          signals.push({ type: "cancel_reschedule", status: "pending_operator", why: "Refund needs operator approval", promise: "Send the refund request to the operator" });
        }
      } else {
        facts.missing = ["hours_before"];
        facts.cancellation_policy = a.cancellation ?? null;
        signals.push({ type: "cancel_reschedule", status: "pending_operator", why: "Cancellation request", promise: "Send the cancellation to the operator" });
      }
      break;
    }
    case "reschedule": {
      facts.weather_policy = a.weather_policy ?? null;
      if (typeof x.hours_before === "number") {
        const notice = checkChangeNotice(a, x.hours_before);
        if (notice.known) facts.change_notice = { hours_before: x.hours_before, need_hours: notice.need, allowed: notice.allowed };
      }
      const cancelled = ctx.slots.filter((s) => s.activity_id === a.id && s.status === "cancelled" && s.starts_at.startsWith(date ?? ctx.today));
      if (cancelled.length) facts.cancelled_slots = cancelled.map((s) => ({ time: s.starts_at.slice(11, 16), reason: s.cancel_reason ?? null }));
      signals.push({ type: "cancel_reschedule", status: "pending_operator", why: "Move to another slot or refund", promise: "Ask the operator to move the booking to the next open slot, or arrange a refund" });
      break;
    }
    case "discount_request":
      facts.discount_policy = "No discount is published.";
      signals.push({ type: "enquiry", status: "pending_operator", why: "Discount request", promise: "Ask the operator about a discount" });
      break;
    case "complaint":
      signals.push({ type: "complaint", status: "needs_human", why: "Complaint", promise: "The operator will call back about the complaint" });
      break;
    case "policy_question":
    case "other_in_domain":
      policySignal(a, x, facts, signals);
      break;
    default:
      break;
  }

  // Everyone asked about is below a published limit: the rule answers it, with no ticket at all (a 12-year-old and 14+ rafting).
  const ruleSaysNo = !!elig?.anyNotEligible && !elig.escalate && elig.people.every((p) => p.result === "not_eligible");
  if (ruleSaysNo) {
    // Focus the answer on the rule: no slots, totals or "send their weight" for someone who cannot join.
    for (const k of ["availability", "quote", "hold", "camels"]) delete facts[k];
    if (Array.isArray(facts.eligibility)) facts.eligibility = (facts.eligibility as { missing?: unknown }[]).map(({ missing: _m, ...rest }) => rest);
    return { facts, ticket: null, hold: null, memory, needsClarification: false };
  }
  if (!signals.length && hasAnswer(facts)) signals.push({ type: "enquiry", status: "ai_resolved", why: "Answered from the data" });
  return finish(facts, signals, a, memory, ctx, headcount, quote, hold);
}

function policySignal(a: Activity, x: Extraction, facts: Record<string, unknown>, signals: Signal[]) {
  const confirm = (why: string) => signals.push({ type: "enquiry", status: "pending_operator", why, promise: "Ask the operator and call the customer back" });
  switch (x.policy_topic) {
    case "transfer":
      facts.transfer_policy = a.transfer_policy ?? null;
      if (a.transfer_policy || a.cancellation?.refundable === false) {
        signals.push({ type: "enquiry", status: "needs_human", why: "Name change on a non-transferable ticket", promise: "The operator will decide on the name change" });
      } else confirm("Transfer policy not in the data");
      return;
    case "weather":
      facts.weather_policy = a.weather_policy ?? null;
      if (!a.weather_policy || /^unverified/i.test(a.weather_policy)) confirm("Weather policy not verified");
      return;
    case "cancellation":
      facts.cancellation_policy = a.cancellation ?? null;
      if (!a.cancellation?.tiers?.length) confirm("Cancellation policy not verified");
      return;
    case "first_timer":
      facts.first_timer_policy = a.first_timer_policy ?? "Not in the data.";
      confirm("First-timer question");
      return;
    default:
      facts.not_in_data = true;
      confirm("Not in the data");
  }
}

function finish(
  facts: Record<string, unknown>,
  signals: Signal[],
  a: Activity | null,
  memory: MemoryPatch,
  ctx: PlanContext,
  headcount: number,
  quote?: Quote | null,
  hold?: TurnPlan["hold"],
): TurnPlan {
  if (!signals.length) return { facts, ticket: null, hold: hold ?? null, memory, needsClarification: false };
  const top = signals.reduce((best, s) => (RANK[s.status] > RANK[best.status] ? s : best));
  const promise = signals.find((s) => s.status !== "ai_resolved" && s.promise)?.promise ?? null;
  const amount = quote?.total_inr ?? (a?.price_inr != null ? a.price_inr * headcount : 0);
  const who = ctx.customerName ? `${ctx.customerName}: ` : "";
  const ticket: TicketPlan = {
    type: top.type,
    status: top.status,
    summary: `${who}${a ? `${a.name}. ` : ""}${signals.map((s) => s.why).filter(unique).join(". ")}`.slice(0, 500),
    amount_at_stake_inr: top.status === "ai_resolved" ? 0 : Math.max(0, amount ?? 0),
    promise: top.status === "ai_resolved" ? null : promise,
  };
  facts.ticket = { status: ticket.status, operator_will: ticket.promise };
  return { facts, ticket, hold: hold ?? null, memory, needsClarification: false };
}

function unique<T>(v: T, i: number, arr: T[]) {
  return arr.indexOf(v) === i;
}

function hasAnswer(facts: Record<string, unknown>) {
  return ["eligibility", "quote", "availability", "refund", "camels", "inventory", "weather_policy", "cancellation_policy"].some((k) => facts[k] != null);
}

/** "10 am" → "10:00", "3pm" → "15:00"; null when there is no clock time. */
export function slotTime(pref: string): string | null {
  const tm = pref.toLowerCase().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (!tm) return null;
  let h = Number(tm[1]);
  if (tm[3] === "pm" && h < 12) h += 12;
  if (tm[3] === "am" && h === 12) h = 0;
  if (!tm[3] && h >= 1 && h <= 6) h += 12; // daytime: "3 baje" is 3 pm
  return h <= 23 ? `${String(h).padStart(2, "0")}:${tm[2] ?? "00"}` : null;
}

function pickSlot(avail: Availability | null, pref: string | null) {
  if (!avail?.open.length) return null;
  if (pref) {
    // An exact slot, else the nearest open one (never silently the first slot of the day).
    const t = slotTime(pref);
    if (t) {
      const mins = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
      return [...avail.open].sort((a, b) => Math.abs(mins(a.time) - mins(t)) - Math.abs(mins(b.time) - mins(t)) || mins(a.time) - mins(b.time))[0];
    }
    const p = pref.toLowerCase();
    const inRange = (lo: number, hi: number) => avail.open.find((s) => Number(s.time.slice(0, 2)) >= lo && Number(s.time.slice(0, 2)) < hi);
    if (/morning|subah/.test(p)) return inRange(5, 12) ?? null;
    if (/afternoon|dopahar/.test(p)) return inRange(12, 16) ?? null;
    if (/evening|sunset|shaam/.test(p)) return inRange(16, 21) ?? null;
  }
  return avail.open[0];
}

function toPerson(p: Extraction["group"][number]): Person {
  return {
    label: p.label ?? undefined,
    age: p.age,
    weight_kg: p.weight_kg,
    height_cm: p.height_cm,
    can_swim: p.can_swim,
    conditions: p.conditions,
    has_guardian: p.has_guardian,
    can_stand_long: p.can_stand_long,
    has_medical_certificate: p.has_medical_certificate,
  };
}

function numberOr(v: unknown) {
  return typeof v === "number" ? v : null;
}

/** Booking facts from this turn for update_memory (whitelisted again there). */
export function memoryPatch(x: Extraction): MemoryPatch {
  const patch: MemoryPatch = { language: x.language };
  if (x.activity_id) patch.activity_id = x.activity_id;
  if (x.date) patch.date = x.date;
  if (x.time_preference) patch.time_preference = x.time_preference;
  if (x.group_size) patch.group_size = x.group_size;
  if (x.group.length) patch.group = x.group;
  const constraints = x.group.flatMap((p) => p.conditions);
  if (constraints.length) patch.constraints = constraints;
  return patch;
}

/** The activity facts the composer may use: stored values only. */
function publicActivity(a: Activity) {
  const { source_note: _s, conflict_note: _c, ...rest } = a as Activity & { source_note?: string; conflict_note?: string };
  void _s;
  void _c;
  return rest;
}

const GENERIC = new Set(["river", "course", "high", "pass", "the", "and", "with", "tour", "ride", "walk", "experience", "pair", "single", "double"]);

/**
 * Other activities of the same operator that a long message also names ("rafting … and the bungee"),
 * so their real price and rules reach the composer instead of "not in our details".
 */
export function alsoMentioned(text: string, all: Activity[], main: Activity | null): Activity[] {
  if (!main) return [];
  return mentionedActivities(text, all).filter((a) => a.id !== main.id).slice(0, 4);
}

const KID = /\b(son|daughter|kid|kids|child|children|boy|girl|beta|beti|bachcha|bachha|bacche|baccha|nephew|niece|bhai|behen|sister|brother)\b|बेटा|बेटी|बच्च/i;

/**
 * Ages the extractor can miss: "under 14" (read as 13), "12 saal", "10 years old", "aged 9".
 * Fills only people with no age, and adds one person when a child is mentioned but the group is empty.
 */
export function fillStatedAges(x: Extraction, text: string): Extraction {
  const t = text.toLowerCase();
  // "one of us is 105 kg": a weight nobody in the group carries yet becomes its own person, so the limit is checked.
  const kg = [...t.matchAll(/\b(\d{2,3})\s*(?:kg|kgs|kilo|kilos|किलो)\b/g)].map((m) => Number(m[1])).filter((n) => n >= 20 && n <= 250);
  for (const w of kg) {
    if (x.group.some((p) => p.weight_kg === w)) continue;
    const blank = x.group.findIndex((p) => p.weight_kg == null && p.age == null);
    const person = { label: null, age: null, weight_kg: w, height_cm: null, can_swim: null, conditions: [], has_guardian: null, can_stand_long: null, has_medical_certificate: null };
    x = blank >= 0 && x.group.length === 1 ? { ...x, group: [{ ...x.group[0], weight_kg: w }] } : { ...x, group: [...x.group.filter((p) => p.age != null || p.weight_kg != null || p.label), person] as Extraction["group"] };
  }
  let age: number | null = null;
  const under = t.match(/\b(?:under|below|less than|younger than)\s+(\d{1,2})\b/) ?? t.match(/\b(\d{1,2})\s*(?:saal|sal|years?|yrs?)?\s*(?:se kam|se chhota|se chota|से कम)/);
  if (under) age = Number(under[1]) - 1;
  else {
    const m =
      t.match(/\b(\d{1,2})\s*(?:-|\s)?(?:saal|sal|years?|yrs?|yo|y\/o|year-old|साल)\b/) ??
      t.match(/\b(?:aged?|age is|umar|umr)\s*(\d{1,2})\b/) ??
      t.match(/(\d{1,2})\s*साल/) ??
      // "my son is 13", "beti 10 ki hai"
      t.match(/\b(?:son|daughter|kid|child|nephew|niece|beta|beti|boy|girl|brother|sister)\s+(?:is\s+|hai\s+)?(?:only\s+|just\s+)?(\d{1,2})\b/);
    if (m) age = Number(m[1]);
  }
  // The model sometimes reads "15 year old" as 14 (it over-applies the "under N" rule): put the stated age back.
  if (!under) {
    const stated = [...t.matchAll(/\b(\d{1,2})\s*(?:-|\s)?(?:saal|sal|years?|yrs?|yo|year-old|साल)/g)].map((m) => Number(m[1]));
    x = { ...x, group: x.group.map((p) => (p.age != null && !stated.includes(p.age) && stated.includes(p.age + 1) ? { ...p, age: p.age + 1 } : p)) };
  }
  if (age == null || age < 1 || age > 99) return x;
  if (x.group.length) {
    if (x.group.length === 1 && x.group[0].age == null) return { ...x, group: [{ ...x.group[0], age }] };
    return x;
  }
  if (!KID.test(text)) return x;
  const person = { label: "child", age, weight_kg: null, height_cm: null, can_swim: null, conditions: [], has_guardian: null, can_stand_long: null, has_medical_certificate: null };
  return { ...x, group: [person] as Extraction["group"], intent: ["other_in_domain", "small_talk", "price", "availability"].includes(x.intent) ? "eligibility" : x.intent };
}
