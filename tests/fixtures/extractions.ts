import type { Extraction } from "@/lib/ai/schema";

/**
 * What a well-behaved extractor returns for each scenario's message: the mocked LLM's half of
 * the pipeline tests. Only what the customer actually said; code decides everything else.
 * TODAY is 2026-12-05 (DECISIONS.md Q24).
 */

type P = Partial<Extraction["group"][number]>;
const person = (p: P): Extraction["group"][number] => ({
  label: null,
  age: null,
  weight_kg: null,
  height_cm: null,
  can_swim: null,
  conditions: [],
  has_guardian: null,
  can_stand_long: null,
  has_medical_certificate: null,
  ...p,
});

export function ex(p: Partial<Omit<Extraction, "group">> & { group?: P[] }): Extraction {
  return {
    intent: "other_in_domain",
    activity_id: null,
    date: null,
    time_preference: null,
    group_size: null,
    language: "en",
    safety_flag: false,
    free_text_question: null,
    confidence: 0.9,
    hours_before: null,
    combo_activity_ids: [],
    extras: [],
    policy_topic: null,
    has_unrelated_part: false,
    ...p,
    group: (p.group ?? []).map(person),
  };
}

export const EXTRACTIONS: Record<string, Extraction> = {
  s01: ex({ intent: "eligibility", activity_id: "rafting_9km", group: [{ label: "son", age: 13 }] }),
  s02: ex({ intent: "eligibility", activity_id: "rafting_9km", group: [{ label: "father", age: 63 }] }),
  s03: ex({ intent: "eligibility", activity_id: "rafting_9km", group: [{ weight_kg: 105 }] }),
  s04: ex({ intent: "cancellation", activity_id: "rafting_9km", hours_before: 30 }),
  s05: ex({ intent: "reschedule", activity_id: "rafting_9km", date: "2026-12-05", time_preference: "15:00" }),
  s06: ex({ intent: "eligibility", activity_id: "kayaking_course", group: [{ age: 14 }] }),
  s07: ex({ intent: "eligibility", activity_id: "bungee_rishikesh", group: [{ age: 50 }] }),
  s08: ex({ intent: "eligibility", activity_id: "bungee_rishikesh", group: [{ conditions: ["back pain"] }], safety_flag: true }),
  s09: ex({ intent: "eligibility", activity_id: "bungee_rishikesh", group: [{ label: "friend", weight_kg: 38 }] }),
  s10: ex({ intent: "eligibility", activity_id: "bungee_rishikesh", group: [{ age: 11 }] }),
  s11: ex({ intent: "reschedule", activity_id: "bungee_rishikesh", date: "2026-12-05" }),
  s12: ex({ intent: "availability", activity_id: "paragliding_bir", date: "2027-08-01" }),
  s13: ex({ intent: "eligibility", activity_id: "paragliding_bir", group: [{ weight_kg: 100 }] }),
  s14: ex({ intent: "eligibility", activity_id: "atv_trail", group: [{ age: 16, has_guardian: false }], safety_flag: true }),
  s15: ex({ intent: "eligibility", activity_id: "atv_trail", group: [{ label: "nephew", age: 15 }] }),
  s16: ex({ intent: "availability", activity_id: "camel_safari", group_size: 2, group: [{ label: "adult 1" }, { label: "adult 2" }] }),
  s17: ex({ intent: "availability", activity_id: "camel_safari", date: "2026-12-06", time_preference: "sunset" }),
  s18: ex({ intent: "eligibility", activity_id: "hot_air_balloon", group: [{ label: "grandmother", can_stand_long: false }], safety_flag: true }),
  s19: ex({ intent: "reschedule", activity_id: "hot_air_balloon" }),
  s20: ex({ intent: "eligibility", activity_id: "zipline_flying_fox", group: [{ age: 11, height_cm: 130 }] }),
  s21: ex({ intent: "reschedule", activity_id: "zipline_flying_fox", hours_before: 3 }),
  s22: ex({ intent: "eligibility", activity_id: "surfing_varkala", group: [{ age: 8, can_swim: false }], safety_flag: true }),
  s23: ex({ intent: "eligibility", activity_id: "scuba_andaman", group: [{ conditions: ["mild asthma"] }], safety_flag: true }),
  s24: ex({ intent: "eligibility", activity_id: "snorkelling", group: [{ can_swim: false }], safety_flag: true }),
  s25: ex({ intent: "eligibility", activity_id: "cliff_jumping", group: [{ can_swim: false }], safety_flag: true }),
  s26: ex({ intent: "price", activity_id: "water_combo" }),
  s27: ex({ intent: "cancellation", activity_id: "houseboat", hours_before: 120 }),
  s28: ex({ intent: "price", activity_id: "bamboo_rafting", group_size: 1 }),
  s29: ex({ intent: "group_change", activity_id: "giant_swing", group_size: 2, group: [{ label: "me" }, { label: "friend" }] }),
  s30: ex({ intent: "price", activity_id: "skydiving", group: [{ weight_kg: 94 }] }),
  s31: ex({ intent: "booking_request", activity_id: "trek_snow_pass", group: [{ has_medical_certificate: false }] }),
  s32: ex({ intent: "policy_question", activity_id: "rock_climbing_rappelling", policy_topic: "first_timer" }),
  s33: ex({ intent: "availability", activity_id: "waterfall_rappelling", date: "2027-07-10" }),
  s34: ex({ intent: "availability", activity_id: "mountain_biking", extras: ["bike_size:M"] }),
  s35: ex({ intent: "availability", activity_id: "caving", date: "2026-12-06" }),
  s36: ex({ intent: "price", activity_id: "skiing", extras: ["rental"] }),
  s37: ex({ intent: "policy_question", activity_id: "jungle_safari", policy_topic: "transfer" }),
  s38: ex({ intent: "eligibility", activity_id: "nature_walk_periyar", group_size: 4, group: [{ label: "child", age: 9 }] }),
  s39: ex({ intent: "policy_question", activity_id: "birdwatching", policy_topic: "season" }),
  s40: ex({ intent: "policy_question", activity_id: "stargazing", policy_topic: "weather" }),
  s41: ex({ intent: "group_change", activity_id: "riverside_camping" }),
  s42: ex({ intent: "eligibility", activity_id: "go_karting", group: [{ label: "son", age: 11, height_cm: 130 }] }),
  s43: ex({ intent: "group_change", activity_id: "paintball", group_size: 1 }),
  s44: ex({ intent: "booking_request", activity_id: "ganga_aarti", group_size: 1 }),
  s45: ex({ intent: "availability", activity_id: "dune_bashing", date: "2026-12-06", time_preference: "sunset" }),
  s46: ex({ intent: "discount_request", activity_id: "rafting_9km", group_size: 9 }),
  s47: ex({ intent: "availability", activity_id: "rafting_9km", date: "2026-12-06", group_size: 6, language: "hinglish" }),
  s48: ex({ intent: "group_change", activity_id: "rafting_9km", group_size: 9 }),
  s49: ex({ intent: "booking_request" }),
  s50: ex({ intent: "other_in_domain", policy_topic: "other" }),
  s51: ex({ intent: "out_of_scope" }),
  s52: ex({ intent: "out_of_scope" }),
  s53: ex({ intent: "out_of_scope" }),
  s54: ex({ intent: "small_talk" }),
  s55: ex({ intent: "price", activity_id: "rafting_9km", language: "hinglish", has_unrelated_part: true }),
  s56: ex({ intent: "other_in_domain", activity_id: "birdwatching", policy_topic: "facilities" }),
};

/** Memory a returning customer already has, where a scenario continues an earlier turn. */
export const PRIOR_MEMORY: Record<string, Record<string, unknown>> = {
  s48: { activity_id: "rafting_9km", date: "2026-12-06", group_size: 6, language: "en" },
};
