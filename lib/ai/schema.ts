import { z } from "zod";

/**
 * What the LLM extracts from one customer message (brief 7.4 step 3). Structured JSON only:
 * the LLM never decides facts, it only says what the customer said.
 */

export const INTENTS = [
  "availability",
  "eligibility",
  "price",
  "booking_request",
  "group_change",
  "cancellation",
  "reschedule",
  "policy_question",
  "complaint",
  "discount_request",
  "small_talk",
  "out_of_scope",
  "other_in_domain",
] as const;
export type Intent = (typeof INTENTS)[number];

export const LANGUAGES = ["en", "hi", "hinglish"] as const;
export type Lang = (typeof LANGUAGES)[number];

const num = z.number().finite().nullable();

export const PersonSchema = z.object({
  label: z.string().max(60).nullable(),
  age: num,
  weight_kg: num,
  height_cm: num,
  can_swim: z.boolean().nullable(),
  conditions: z.array(z.string().max(80)).max(10),
  has_guardian: z.boolean().nullable(),
  can_stand_long: z.boolean().nullable(),
  has_medical_certificate: z.boolean().nullable(),
});

export const ExtractionSchema = z.object({
  intent: z.enum(INTENTS),
  activity_id: z.string().max(60).nullable(),
  /** YYYY-MM-DD, resolved from words like "tomorrow" against today's date given in the prompt. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  time_preference: z.string().max(40).nullable(),
  group: z.array(PersonSchema).max(30),
  group_size: z.number().int().min(1).max(200).nullable(),
  language: z.enum(LANGUAGES),
  safety_flag: z.boolean(),
  free_text_question: z.string().max(300).nullable(),
  confidence: z.number().min(0).max(1),
  /** Hours until the booked activity, only when the customer states it ("rafting is in 30 hours"). */
  hours_before: num,
  /** Other activities named in a combo question, as seeded ids. */
  combo_activity_ids: z.array(z.string().max(60)).max(6),
  /** Things asked for beyond the base activity: "rental", or a size like "bike_size:M". */
  extras: z.array(z.string().max(40)).max(6),
  /** For policy questions: which policy the customer asks about. */
  policy_topic: z.enum(["cancellation", "weather", "transfer", "first_timer", "season", "facilities", "other"]).nullable(),
  /** The message also had an unrelated part (a poem, a birthday) that the AI ignores. */
  has_unrelated_part: z.boolean(),
});
export type Extraction = z.infer<typeof ExtractionSchema>;

/** JSON Schema sent to the models' structured-output modes. */
export const extractionJsonSchema = z.toJSONSchema(ExtractionSchema, { target: "draft-7" }) as Record<string, unknown>;

/** Parses model output; returns null when it is not valid JSON for the schema. */
export function parseExtraction(raw: string | unknown): Extraction | null {
  let value = raw;
  if (typeof raw === "string") {
    const text = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
    try {
      value = JSON.parse(text);
    } catch {
      return null;
    }
  }
  // Models sometimes leave out empty lists and false flags: fill only those defaults, nothing factual.
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const v = value as Record<string, unknown>;
    const defaults: Record<string, unknown> = {
      activity_id: null, date: null, time_preference: null, group: [], group_size: null, safety_flag: false,
      free_text_question: null, hours_before: null, combo_activity_ids: [], extras: [], policy_topic: null, has_unrelated_part: false,
    };
    for (const [k, d] of Object.entries(defaults)) if (v[k] === undefined) v[k] = d;
    if (Array.isArray(v.group)) {
      v.group = v.group.map((p) => {
        const person = { label: null, age: null, weight_kg: null, height_cm: null, can_swim: null, conditions: [], has_guardian: null, can_stand_long: null, has_medical_certificate: null };
        return p && typeof p === "object" ? { ...person, ...Object.fromEntries(Object.entries(p).filter(([, x]) => x !== undefined)) } : p;
      });
    }
  }
  const parsed = ExtractionSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
