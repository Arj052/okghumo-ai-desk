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
  // Activities named in any language (Hindi "पैराग्लाइडिंग" too) count most.
  const named = mentionedActivities(text, activities);
  const score = (op: string) => {
    let n = named.filter((a) => a.operator_id === op).length * 3;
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

/** Words (English, Hinglish, Hindi) that name each activity. Order matters only for display. */
const ACTIVITY_WORDS: Record<string, RegExp> = {
  bamboo_rafting: /bamboo raft/,
  rafting_9km: /(?<!bamboo )\brafting\b|\braft\b|राफ्टिंग/,
  kayaking_course: /\bkayak(ing)?\b|कयाकिंग/,
  cliff_jumping: /\bcliff\b/,
  bungee_rishikesh: /\bbung(ee|y)\b|बंजी/,
  giant_swing: /\bgiant swing\b|\bswing\b/,
  zipline_flying_fox: /\bzip ?line\b|\bflying fox\b|ज़िपलाइन|जिपलाइन/,
  rock_climbing_rappelling: /\brock climbing\b|\bclimbing\b/,
  waterfall_rappelling: /\bwaterfall\b/,
  riverside_camping: /\bcamping\b|\bcamp out\b|कैंपिंग/,
  ganga_aarti: /\baarti\b|आरती/,
  paragliding_bir: /\bparaglid(e|ing|er)\b|पैराग्लाइडिंग|पैराग्लाइड/,
  trek_snow_pass: /\btrek(king)?\b|ट्रेक/,
  skiing: /\bski(ing)?\b|स्कीइंग/,
  mountain_biking: /\b(mountain )?biking\b|\bmtb\b|\bcycling\b/,
  caving: /\bcav(e|es|ing)\b/,
  surfing_varkala: /\bsurf(ing)?\b|सर्फिंग/,
  scuba_andaman: /\bscuba\b|\bdiving\b|स्कूबा/,
  snorkelling: /\bsnorkel(l?ing)?\b|स्नॉर्कलिंग/,
  water_combo: /\bwater sports?\b|\bjet ?ski\b|\bparasailing\b|\bbanana ride\b/,
  houseboat: /\bhouse ?boat\b|हाउसबोट/,
  nature_walk_periyar: /\bnature walk\b/,
  birdwatching: /\bbird ?watching\b|\bbirding\b/,
  hot_air_balloon: /\b(hot air )?balloon\b|बैलून/,
  skydiving: /\bsky ?div(e|ing)\b|स्काईडाइविंग/,
  camel_safari: /\bcamel\b|ऊंट|\bunt safari\b/,
  dune_bashing: /\bdune\b/,
  jungle_safari: /\bjungle safari\b|\btiger safari\b|\branthambore\b/,
  atv_trail: /\batv\b|\bquad bik/,
  go_karting: /\bkart(ing)?\b|\bgo-?kart/,
  paintball: /\bpaint ?ball\b/,
  stargazing: /\bstar ?gazing\b|\btelescope\b/,
};

/** Activities the message names, in the order they are first mentioned. */
export function mentionedActivities(text: string, activities: Activity[]): Activity[] {
  const t = text.toLowerCase();
  return activities
    .map((a) => ({ a, at: ACTIVITY_WORDS[a.id] ? t.search(ACTIVITY_WORDS[a.id]) : -1 }))
    .filter((m) => m.at >= 0)
    .sort((p, q) => p.at - q.at)
    .map((m) => m.a);
}
