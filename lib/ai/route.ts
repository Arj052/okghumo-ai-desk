import type { Activity } from "@/lib/tools/types";

/**
 * India-wide chat: one chat box for every operator. Before a turn, code reads the message and
 * picks the operator whose activities or places it names, so "scuba in the Andamans" or
 * "camel safari" reaches the right operator even if the customer is on another region.
 * Pure keyword scoring in code, no model call. Unknown places (say Goa) route by activity only;
 * the composer then says that place is not covered and offers the real location.
 */

const OP_WORDS: Record<string, string[]> = {
  op_ganga: ["rishikesh", "ganga", "ganges", "uttarakhand", "rafting", "raft", "bungee", "bungy", "kayak", "kayaking", "cliff", "zipline", "swing", "rappel", "rappelling", "aarti", "camping"],
  op_himalaya: ["himachal", "manali", "bir", "billing", "paragliding", "paraglide", "paraglider", "ski", "skiing", "snow", "trek", "trekking", "hike", "biking", "cycling", "mtb", "cave", "caving", "kullu", "spiti"],
  op_coast: ["kerala", "andaman", "andamans", "havelock", "varkala", "alleppey", "periyar", "scuba", "dive", "diving", "snorkel", "snorkelling", "snorkeling", "surf", "surfing", "parasailing", "jet", "banana", "houseboat", "backwaters", "bamboo", "birdwatching", "beach", "sea", "goa"],
  op_thar: ["rajasthan", "jaipur", "thar", "desert", "dune", "dunes", "camel", "balloon", "skydive", "skydiving", "ranthambore", "tiger", "jungle", "safari", "atv", "quad", "karting", "kart", "paintball", "stargazing", "stars"],
};

export function routeOperator(text: string, current: string, activities: Activity[]): string {
  const words = new Set(text.toLowerCase().split(/[^a-zऀ-ॿ]+/).filter(Boolean));
  const score = (op: string) => {
    let n = 0;
    for (const w of OP_WORDS[op] ?? []) if (words.has(w)) n += 2;
    for (const a of activities)
      if (a.operator_id === op)
        for (const w of a.name.toLowerCase().replace(/\(.*?\)/g, " ").split(/[^a-z]+/))
          if (w.length >= 5 && words.has(w)) n += 1;
    return n;
  };
  const ops = [...new Set(activities.map((a) => a.operator_id))];
  const best = ops.map((op) => ({ op, n: score(op) })).sort((a, b) => b.n - a.n)[0];
  // Stay put unless another operator clearly fits better than the current one.
  return best && best.n > 0 && best.n > score(current) ? best.op : current;
}
