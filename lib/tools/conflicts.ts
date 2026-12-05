import type { Rules } from "./types";

/**
 * Looser limits from each activity's `conflict_note` (data/seed_data.json), so the borderline
 * rule can be applied (DECISIONS.md, Q18): a value that fails only the stricter stored limit but
 * passes the looser source escalates instead of declining.
 *
 * `null` means the looser source sets no limit at all. Copied by hand from the note text; if a
 * conflict_note changes, update this map and its test.
 */
export const LOOSER_LIMITS: Record<string, Partial<Record<keyof Rules, number | null>>> = {
  // "Jumpin Heights lists 12+ and 35-110 kg with no upper age. National guideline (2017) says 12-45 and 40-110 kg."
  bungee_rishikesh: { max_age: null, min_weight_kg: 35 },
  // "Listing says about 10-12+ and 130 cm. Stricter value (12) stored. Borderline height or age goes to a human."
  go_karting: { min_age: 10 },
};
