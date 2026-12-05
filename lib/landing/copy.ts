/**
 * All landing-page copy in one place, so it is easy to rewrite.
 *
 * Copy rules (CLAUDE_CODE_PROMPT_v3.md, section 5.5): no invented marketing claims,
 * testimonials, customer counts or prices. Lines the team has not written yet are
 * wrapped in draft() and shown on the page with a dotted underline. Every draft is
 * listed in DECISIONS.md under "Placeholders waiting for real copy".
 *
 * Facts about how the AI behaves come from the project brief and data/test_scenarios.json.
 * Numbers come from data/seed_data.json through lib/landing/data.ts.
 */
import scenarios from "@/data/test_scenarios.json";
import { media } from "@/lib/design-tokens";
import { activityById, activityCount, capacityOf, formatInr, operators, safetyTopicCount } from "./data";

export type Copy = { text: string; draft?: boolean };
const draft = (text: string): Copy => ({ text, draft: true });
const fact = (text: string): Copy => ({ text });

export function customerSays(scenarioId: string): string {
  const s = scenarios.scenarios.find((x) => x.id === scenarioId);
  if (!s) throw new Error(`Scenario ${scenarioId} is not in test_scenarios.json`);
  return s.customer_says;
}

/* ---------- Values pulled from the data for use in sentences ---------- */

const paragliding = activityById("paragliding_bir");
const heavyBand = paragliding.weight_bands?.find((b) => b.surcharge_inr > 0);
const monsoon = (paragliding as { blackout_periods?: { from: string; to: string }[] }).blackout_periods?.[0];
const camel = activityById("camel_safari");
const camelLimit = (camel.rules as { two_riders_max_combined_weight_kg?: number }).two_riders_max_combined_weight_kg;

function dayMonth(mmdd: string | undefined): string {
  if (!mmdd) return "";
  const [m, d] = mmdd.split("-").map(Number);
  const month = new Date(Date.UTC(2026, m - 1, 1)).toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
  return `${d} ${month}`;
}

/* ---------- Copy ---------- */

export const brand = {
  name: "OkGhumo",
  fullName: "OkGhumo AI Desk",
};

export const nav = [
  { label: "How it works", href: "#route" },
  { label: "What it handles", href: "#handles" },
  { label: "Operators", href: "#operators" },
  { label: "Questions", href: "#faq" },
];

export const hero = {
  eyebrow: fact("For adventure operators"),
  eyebrowNote: fact("Concept demo, sample data"),
  titleLine1: draft("Every enquiry answered,"),
  titleLine2: draft("even mid-river."),
  intro: draft(
    "An AI desk that replies to your customers in English, Hindi and Hinglish from your own prices, slots and rules, then shows you everything it did while you were away.",
  ),
  primaryCta: { label: "See the operator dashboard", href: "/operator" },
  secondaryCta: { label: "How it works", href: "#route" },
  demo: {
    title: "Try it as a customer",
    caption: "Demo request",
    operatorLabel: "Operator",
    operatorPlaceholder: "Pick an operator",
    whenLabel: "When",
    anyDay: "Any day",
    guestsLabel: "Guests",
    submit: "Open the chat",
    errorNoOperator: "Pick an operator to try the chat.",
    success: "Opening the chat…",
  },
};

export const stats = [
  { key: "operators", label: "demo operators" },
  { key: "activities", label: "activities in the data" },
  { key: "slots", label: "slots, next 14 days" },
  { key: "safety", label: "safety topics sent to you" },
] as const;

export const route = {
  number: "01",
  label: "How it works",
  titleLine1: fact("One line south,"),
  titleLine2: fact("four operators on it."),
  intro: fact(
    "Follow the red line from Bir to Varkala. At each stop, a real question from the test data and what the AI does with it.",
  ),
  mediaNote: "Map image from the Draftly preset, to be replaced with India",
  stops: [
    {
      operatorId: "op_himalaya",
      place: "Bir-Billing",
      coords: "32°03'N 76°43'E",
      scenarioId: "s13",
      outcome: fact(
        `Inside the heavier weight band: ${formatInr(heavyBand?.surcharge_inr ?? 0)} extra, and the pilot must agree. Logged as a request for you, never a promise.`,
      ),
    },
    {
      operatorId: "op_ganga",
      place: "Rishikesh",
      coords: "30°05'N 78°16'E",
      scenarioId: "s05",
      outcome: fact(
        "The 3 pm slot is cancelled. All nine guests are offered the next open slots together, in one ticket for you to approve.",
      ),
    },
    {
      operatorId: "op_thar",
      place: "Jaipur",
      coords: "26°55'N 75°49'E",
      scenarioId: "s16",
      outcome: fact(
        `Two riders share a camel only under ${camelLimit} kg combined, so it offers two camels and quotes both.`,
      ),
    },
    {
      operatorId: "op_coast",
      place: "Varkala",
      coords: "8°44'N 76°43'E",
      scenarioId: "s22",
      outcome: fact("Swimming is a safety question. No opinion from the AI: it goes straight to the owner."),
    },
  ],
};

export const handles = {
  number: "02",
  label: "What it handles",
  titleLine1: fact("Four kinds of question,"),
  titleLine2: fact("one rule: your data."),
  intro: fact(
    "Every price, limit and slot in a reply comes from the operator's own data. If the data doesn't say, the AI says you will confirm.",
  ),
  answered: "Answered by AI",
  sentToYou: "Sent to you",
  cards: [
    {
      tag: "Availability",
      image: media.tourKayak,
      imageAlt: "Two people paddling a sea kayak beneath a waterfall",
      activityId: "rafting_9km",
      scenarioId: "s47",
      outcome: fact("Checks seats for six tomorrow and replies in Hinglish. Holds nothing until you confirm."),
      handledBy: "ai" as const,
    },
    {
      tag: "Seasons",
      image: media.tourRidge,
      imageAlt: "A hiker on a granite ledge high above a fjord",
      activityId: "paragliding_bir",
      scenarioId: "s12",
      outcome: fact(
        `Flying is closed ${dayMonth(monsoon?.from)} to ${dayMonth(monsoon?.to)} for the monsoon, confirmed each year. It offers other dates.`,
      ),
      handledBy: "ai" as const,
    },
    {
      tag: "Safety",
      image: media.tourLofoten,
      imageAlt: "Red fishing cabins on stilts below steep peaks",
      activityId: "scuba_andaman",
      scenarioId: "s23",
      outcome: fact("Asthma is on the exclusion list. The AI judges nothing and puts it in your Needs-you-now list."),
      handledBy: "you" as const,
    },
    {
      tag: "Not in the data",
      image: media.tourAurora,
      imageAlt: "Green northern lights over a cabin by the shore",
      activityId: "stargazing",
      scenarioId: "s40",
      outcome: fact("There is no cloudy-sky policy in the data, so it says you will confirm and adds it to your list."),
      handledBy: "you" as const,
    },
  ],
  seeAll: "See all activities",
  hideAll: "Show fewer",
  filterAll: "All operators",
  verified: "Rules verified",
  unverified: "Rules not verified: questions go to you",
  capacity: (id: string) => {
    const c = capacityOf(id);
    return c ? `Max ${c} a slot` : "";
  },
};

export const promises = {
  number: "03",
  label: "The rules it keeps",
  titleLine1: fact("The AI talks."),
  titleLine2: fact("The code decides."),
  items: [
    {
      value: "0",
      label: "prices it makes up",
      body: fact(
        "Every number in a reply must appear in your data or the customer's own message. If it doesn't, the reply is blocked.",
      ),
    },
    {
      value: String(safetyTopicCount),
      label: "safety topics sent to you",
      body: fact(
        "Pregnancy, heart, back, asthma, swimming and more. The AI never gives an opinion on them; you decide.",
      ),
    },
    {
      value: "0",
      label: "bookings it confirms alone",
      body: fact(
        "It records a request and says you will confirm. It only says “booked” once you have approved the slot.",
      ),
    },
  ],
};

export const operatorsSection = {
  number: "04",
  label: "Demo operators",
  titleLine1: fact(`${operators.length} operators,`),
  titleLine2: fact(`${activityCount} activities.`),
  intro: fact("Invented businesses for this demo, with real published age and weight rules. Hover or tap a name."),
  image: media.guide,
  imageAlt: "A guide in a red jacket at the helm of a small boat",
  activities: "activities",
  speaks: "Replies in",
};

export const included = {
  number: "05",
  label: "What an operator gets",
  titleLine1: draft("Everything but"),
  titleLine2: draft("the river."),
  intro: draft(
    "Open the dashboard at 8 pm and the whole day is there: what customers asked, what the AI said, and what still needs you.",
  ),
  image: media.detailThermos,
  imageAlt: "Gloved hands holding a red enamel cup of coffee over a boat rail",
  items: [
    { title: fact("A “While you were away” summary"), body: fact("Questions, answers and money waiting, in one sentence.") },
    { title: fact("A Needs-you-now list"), body: fact("Safety, complaints and anything the AI could not confirm, with big buttons.") },
    { title: fact("Live slots"), body: fact("Seats left for today, and a one-tap bad-weather cancel that moves the whole group.") },
    { title: fact("Every promise the AI made"), body: fact("Each one logged, so nothing it told a customer is lost.") },
    { title: fact("Made for a phone"), body: fact("Large text, one column, plain words instead of jargon.") },
  ],
};

export const faq = {
  number: "06",
  label: "Good questions",
  title: fact("Before you switch it on."),
  items: [
    {
      q: "What if the AI doesn't know the answer?",
      a: fact(
        "It says you will confirm and adds the question to your list. It never answers from general knowledge, so it won't guess the weather or the best season.",
      ),
    },
    {
      q: "Can it confirm a booking by itself?",
      a: fact(
        "No. It records a request and holds nothing until you approve. Even if a customer insists, it will not say they are booked.",
      ),
    },
    {
      q: "What about medical and safety questions?",
      a: fact(
        `There are ${safetyTopicCount} safety topics, from pregnancy to swimming. The AI gives no opinion on any of them; each one lands in your Needs-you-now list.`,
      ),
    },
    {
      q: "Which languages can customers use?",
      a: fact("English, Hindi and Hinglish, by voice or by typing."),
    },
    {
      q: "What does it cost?",
      a: draft("Pricing to come. The team has not set it yet."),
    },
  ],
};

export const finalCta = {
  eyebrow: fact("Concept demo"),
  titleLine1: draft("See your Saturday"),
  titleLine2: draft("before Monday."),
  body: draft("Open the operator dashboard with a full day of sample enquiries, or play the customer and try to trip the AI up."),
  primary: { label: "Open the dashboard", href: "/operator" },
  secondary: { label: "Talk to the AI as a customer", href: "/chat" },
};

export const footer = {
  tagline: draft("An AI desk for adventure operators."),
  demoLabel: "Concept / demo data. No real payments.",
  draftNote: "Lines with a dotted underline are draft copy waiting for the team's wording.",
};
