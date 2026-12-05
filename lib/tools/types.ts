/**
 * Shapes of the seed data (data/seed_data.json) as the tools see them.
 * Any field that is null or missing is UNKNOWN, never a default (brief section 6).
 */

export type PriceUnit = "per_person" | "per_rider" | "per_boat" | "per_camel" | "per_vehicle" | "free";

export type Rules = {
  min_age?: number;
  max_age?: number;
  min_weight_kg?: number;
  max_weight_kg?: number;
  min_height_cm?: number;
  swimming_required?: boolean;
  swim_note?: string | null;
  adult_required_under_age?: number;
  must_stand_minutes?: number;
  max_riders_per_camel?: number;
  two_riders_max_combined_weight_kg?: number;
  id_required_for_all?: boolean;
  trial_test_required?: boolean;
  parental_consent_under_age?: number;
  adult_supervision_under_age?: number;
  min_group_size?: number;
  pilot_min_age?: number;
  medical_certificate_above_ft?: number;
};

export type CancellationTier = { hours_before_min: number; refund_pct: number; note?: string };

export type Cancellation = {
  tiers?: CancellationTier[];
  policy?: string;
  refundable?: boolean;
  change_notice_hours?: number;
  note?: string;
};

export type Blackout = { from: string; to: string; recurring: boolean; status: string; reason: string };

export type WeightBand = {
  from_kg: number;
  to_kg: number;
  surcharge_inr: number;
  requires_human_confirm?: boolean;
  note?: string;
};

export type Surcharge = { condition: string; amount_inr: number; unit: string };

export type Activity = {
  id: string;
  operator_id: string;
  name: string;
  category: string;
  location: string;
  price_inr: number | null;
  price_unit: PriceUnit | string;
  duration_min: number;
  rules_status: "published" | "unverified" | string;
  rules: Rules | null;
  bookable?: boolean;
  medical_exclusions?: string[];
  cancellation?: Cancellation;
  weather_policy?: string;
  notes?: string;
  conflict_note?: string | null;
  min_group_size?: number;
  group_policy?: string;
  first_timer_policy?: string;
  swim_question_policy?: string;
  season_question_policy?: string;
  capacity_note?: string;
  blackout_periods?: Blackout[];
  weight_bands?: WeightBand[];
  documents_required?: string[];
  rental_addon?: { status: string; note?: string };
  inventory?: { bike_sizes?: Record<string, number> };
  guide_confirmation_required?: boolean;
  individual_prices_dummy?: Record<string, number>;
  combo_price?: { status: string; note?: string };
  minimum_charge_per_trip_inr?: number;
  surcharges?: Surcharge[];
  transfer_policy?: string;
  pricing_note?: string;
  source_note?: string;
};

export type Slot = {
  id: string;
  activity_id: string;
  /** ISO timestamp with the IST offset, e.g. 2026-12-05T15:00:00+05:30 */
  starts_at: string;
  capacity: number;
  /** Seats already taken (booked or confirmed holds). */
  held: number;
  status: "open" | "full" | "cancelled" | string;
  cancel_reason?: string | null;
};

/** One person in the customer's group, with only what the customer actually said. */
export type Person = {
  label?: string;
  age?: number | null;
  weight_kg?: number | null;
  height_cm?: number | null;
  can_swim?: boolean | null;
  /** Medical conditions in the customer's own words. Any condition goes to a human. */
  conditions?: string[];
  /** For minors: is a parent or guardian coming? */
  has_guardian?: boolean | null;
  /** Can the person stand for the activity's required time? */
  can_stand_long?: boolean | null;
  has_medical_certificate?: boolean | null;
};

/** A plain fact the composer may state. `limit` and `value` are the exact stored and given numbers. */
export type Reason = {
  code: string;
  message: string;
  rule?: string;
  limit?: number | string;
  value?: number | string;
};
