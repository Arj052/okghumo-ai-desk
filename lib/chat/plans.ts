import { media } from "@/lib/design-tokens";
import { activities, DEMO_TODAY, generateSlots } from "@/lib/data/seed";
import type { Activity } from "@/lib/tools/types";

export type PlanTier = {
  id: string;
  name: string;
  badge?: string;
  priceInr: number;
  unitLabel: string;
  perks: string[];
};

export type SlotIndication = {
  time: string;
  seatsLeft: number;
  status: "open" | "full" | "cancelled";
  reason?: string | null;
};

export type RelatedExcitingPlan = {
  id: string;
  name: string;
  priceInr: number;
  tagline: string;
  image: string;
};

export type ChatPlanCard = {
  activityId: string;
  operatorId: string;
  name: string;
  location: string;
  category: string;
  image: string;
  durationMin: number;
  priceInr: number;
  bookable: boolean;
  rulesStatus: "published" | "unverified";
  rulesList: string[];
  indications: string[];
  medicalExclusions: string[];
  cancellationSummary: string;
  slots: SlotIndication[];
  plans: PlanTier[];
  excitingUpgrade: RelatedExcitingPlan | null;
};

const ACTIVITY_IMAGE: Record<string, string> = {
  rafting_9km: media.tourKayak,
  kayaking_course: media.tourKayak,
  cliff_jumping: media.tourLofoten,
  bungee_rishikesh: media.tourRidge,
  giant_swing: media.tourTraverse,
  zipline_flying_fox: media.tourVoyage,
  rock_climbing_rappelling: media.tourRidge,
  waterfall_rappelling: media.tourLofoten,
  riverside_camping: media.tourAurora,
  ganga_aarti: media.ctaDusk,
  paragliding_bir: media.tourVoyage,
  trek_triund: media.tourTraverse,
  river_crossing_manali: media.tourKayak,
  kayaking_varkala: media.tourKayak,
  scuba_andaman: media.tourLofoten,
  houseboat_alleppey: media.tourAurora,
  hot_air_balloon_jaipur: media.tourVoyage,
  desert_safari_jaisalmer: media.ctaDusk,
};

const EXCITING_PAIR: Record<string, { id: string; tagline: string }> = {
  rafting_9km: { id: "bungee_rishikesh", tagline: "Level up: 83m Bungee Jump in Rishikesh" },
  cliff_jumping: { id: "rafting_9km", tagline: "Pair with 9 km River Rafting" },
  kayaking_course: { id: "rafting_9km", tagline: "Add 9 km River Rafting for ₹800" },
  bungee_rishikesh: { id: "giant_swing", tagline: "Double thrill: add Giant Swing (pair)" },
  giant_swing: { id: "bungee_rishikesh", tagline: "Go solo extreme: 83m Bungee Jump" },
  zipline_flying_fox: { id: "bungee_rishikesh", tagline: "Ready for more? Try 83m Bungee Jump" },
  riverside_camping: { id: "rafting_9km", tagline: "Morning add-on: 9 km River Rafting" },
  paragliding_bir: { id: "bungee_rishikesh", tagline: "Next thrill: 83m Bungee in Rishikesh" },
};

function imageFor(a: Activity): string {
  if (ACTIVITY_IMAGE[a.id]) return ACTIVITY_IMAGE[a.id];
  if (a.category === "water") return media.tourKayak;
  if (a.category === "air") return media.tourVoyage;
  if (a.category === "heights") return media.tourRidge;
  if (a.category === "stay") return media.tourAurora;
  return media.ctaDusk;
}

function buildRulesList(a: Activity): string[] {
  const out: string[] = [];
  const r = a.rules;
  if (r) {
    if (r.min_age != null && r.max_age != null) out.push(`Age: ${r.min_age}–${r.max_age} yrs`);
    else if (r.min_age != null) out.push(`Min age: ${r.min_age}+ yrs`);
    if (r.min_weight_kg != null && r.max_weight_kg != null) out.push(`Weight: ${r.min_weight_kg}–${r.max_weight_kg} kg`);
    if (r.min_height_cm != null) out.push(`Min height: ${r.min_height_cm} cm`);
    if (r.swimming_required === false) out.push("No swimming required");
    if (r.swimming_required === true) out.push("Swimming required");
  }
  if (a.min_group_size && a.min_group_size > 1) out.push(`Min group: ${a.min_group_size} people`);
  if (!out.length) out.push("Operator confirms eligibility");
  return out;
}

function buildIndications(a: Activity): string[] {
  const out: string[] = [];
  if (a.weather_policy) out.push(a.weather_policy);
  if (a.blackout_periods?.length) {
    for (const bp of a.blackout_periods) {
      out.push(`Seasonal: ${bp.reason} (${bp.from} to ${bp.to})`);
    }
  }
  if (a.notes) out.push(a.notes);
  if (!out.length) out.push("Carry valid govt ID & wear comfortable athletic gear.");
  return out.slice(0, 3);
}

function buildCancellation(a: Activity): string {
  if (a.cancellation?.tiers?.length) {
    return a.cancellation.tiers
      .map((t) => `${t.refund_pct}% refund (${t.hours_before_min}h+ before)`)
      .join(" · ");
  }
  if (a.cancellation?.change_notice_hours) {
    return `Free changes ${a.cancellation.change_notice_hours}h+ before slot`;
  }
  return "Standard operator cancellation policy applies";
}

function buildPlans(a: Activity): PlanTier[] {
  const base = a.price_inr ?? 0;
  if (base <= 0) {
    return [
      {
        id: "free",
        name: "Open Entry Pass",
        badge: "Free",
        priceInr: 0,
        unitLabel: "free",
        perks: ["No ticket required", "Guided timing info included"],
      },
    ];
  }
  const groupPrice = Math.round(base * 0.9);
  const proPrice = base + 500;
  return [
    {
      id: "standard",
      name: "Standard Plan",
      priceInr: base,
      unitLabel: "per person",
      perks: [`${a.duration_min} min session`, "Safety gear & briefing included", "Instant slot request"],
    },
    {
      id: "squad",
      name: "Squad / Group Saver",
      badge: "Save 10%",
      priceInr: groupPrice,
      unitLabel: "per person (4+)",
      perks: ["10% group discount", "Priority slot grouping", "Dedicated coordinator"],
    },
    {
      id: "thrill_media",
      name: "Pro + Action Reel",
      badge: "Popular",
      priceInr: proPrice,
      unitLabel: "per person",
      perks: ["Everything in Standard", "GoPro HD reel & 15 photos", "Priority check-in"],
    },
  ];
}

export function buildPlanCard(a: Activity): ChatPlanCard {
  const allSlots = generateSlots().filter((s) => s.activity_id === a.id && s.starts_at.startsWith(DEMO_TODAY));
  const slots: SlotIndication[] = allSlots.map((s) => ({
    time: s.starts_at.slice(11, 16),
    seatsLeft: Math.max(0, s.capacity - s.held),
    status: s.status as SlotIndication["status"],
    reason: s.cancel_reason,
  }));

  const pairMeta = EXCITING_PAIR[a.id];
  const pairActivity = pairMeta ? activities.find((x) => x.id === pairMeta.id) : null;

  return {
    activityId: a.id,
    operatorId: a.operator_id,
    name: a.name,
    location: a.location,
    category: a.category,
    image: imageFor(a),
    durationMin: a.duration_min,
    priceInr: a.price_inr ?? 0,
    bookable: a.bookable !== false,
    rulesStatus: a.rules_status === "published" ? "published" : "unverified",
    rulesList: buildRulesList(a),
    indications: buildIndications(a),
    medicalExclusions: a.medical_exclusions ?? [],
    cancellationSummary: buildCancellation(a),
    slots,
    plans: buildPlans(a),
    excitingUpgrade: pairActivity
      ? {
          id: pairActivity.id,
          name: pairActivity.name,
          priceInr: pairActivity.price_inr ?? 0,
          tagline: pairMeta.tagline,
          image: imageFor(pairActivity),
        }
      : null,
  };
}

/** Match relevant activities from the customer's query + AI reply for an operator. */
export function matchPlanCards(operatorId: string, query: string, reply: string): ChatPlanCard[] {
  const opActivities = activities.filter((a) => a.operator_id === operatorId);
  const haystack = `${query} ${reply}`.toLowerCase();

  const scored = opActivities
    .map((a) => {
      const tokens = [
        a.name.toLowerCase(),
        a.id.replace(/_/g, " "),
        a.category.toLowerCase(),
        a.location.toLowerCase(),
      ];
      let score = 0;
      for (const tok of tokens) {
        for (const word of tok.split(/[\s()/-]+/)) {
          if (word.length >= 3 && haystack.includes(word)) score += 1;
        }
      }
      if (haystack.includes(a.name.toLowerCase())) score += 5;
      return { a, score };
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score);

  const picked = scored.length ? scored.slice(0, 2).map((x) => x.a) : opActivities.slice(0, 2);
  return picked.map(buildPlanCard);
}
