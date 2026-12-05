import { seedData } from "@/lib/data/seed";

/**
 * Safety gate (brief 7.4 step 2): runs in code before any LLM answer.
 * Keywords come from seed_data.json `safety_escalation.topics`, matched as whole words or phrases,
 * case-insensitive (team answer Q17). "alone" is dropped: "I am travelling alone" (s28) is a price
 * question; the extractor's safety_flag still catches a minor travelling alone.
 */

const DROPPED = new Set(["alone"]);

type Topic = { id: string; keywords: string[] };
const topics = (seedData.safety_escalation.topics as Topic[]).map((t) => ({
  id: t.id,
  patterns: t.keywords
    .filter((k) => !DROPPED.has(k.toLowerCase()))
    .map((k) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(k.toLowerCase()).replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "iu")),
}));

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Topic ids whose keywords appear in the message. */
export function matchSafetyTopics(message: string): string[] {
  const text = message.normalize("NFC");
  return topics.filter((t) => t.patterns.some((p) => p.test(text))).map((t) => t.id);
}

/** Weather words in a cancel or reschedule request are about moving the slot, not safety advice (Q17, s11). */
export const WEATHER_TOPIC = "weather_safety";
