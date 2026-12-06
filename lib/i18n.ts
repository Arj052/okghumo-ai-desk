import type { Lang } from "@/lib/ai/schema";

/**
 * Fixed customer messages (brief 7.6) in English, Hindi and Hinglish.
 *
 * DRAFT wording (Q14 "friendly and short"): written by the build, waiting for team approval.
 * The safety message is the exception: its Hinglish and English come word for word from
 * seed_data.json `safety_escalation.customer_message_template`.
 * Listed in DECISIONS.md under "Placeholders waiting for real copy".
 */

export type TemplateKey =
  | "safety"
  | "small_talk"
  | "out_of_scope"
  | "out_of_scope_final"
  | "clarify"
  | "fallback"
  | "operator_will_confirm"
  | "bookings_only_note";

export const templates: Record<TemplateKey, Record<Lang, string>> = {
  safety: {
    en: "I can't answer this myself. The operator will confirm for your safety, and I've noted your request.",
    hinglish: "Main is sawaal ka jawab khud nahi de sakta. Safety ke liye operator aapko confirm karenge. Maine aapki request note kar li hai.",
    hi: "मैं इस सवाल का जवाब खुद नहीं दे सकता। आपकी सुरक्षा के लिए ऑपरेटर आपको कन्फ़र्म करेंगे। मैंने आपकी रिक्वेस्ट नोट कर ली है।",
  },
  small_talk: {
    en: "Hey! What are we sending this time? Ask me about an activity, a date, prices or age and weight rules.",
    hinglish: "Hey! Kya plan hai? Kisi activity, date, price ya age aur weight rules ke baare mein poochho.",
    hi: "नमस्ते! मैं मदद के लिए हूँ। किसी एक्टिविटी, तारीख, कीमत या उम्र और वज़न के नियमों के बारे में पूछिए।",
  },
  out_of_scope: {
    en: "Ha, that's off my trail map. I'm all about adventures here: want to check a date or a price?",
    hinglish: "Yeh mere trail map pe nahi hai. Main sirf adventures ke liye hoon: koi date ya price check karein?",
    hi: "माफ़ कीजिए, मैं सिर्फ़ बुकिंग और एक्टिविटी में मदद कर सकता हूँ। कोई तारीख या कीमत देखें?",
  },
  out_of_scope_final: {
    en: "I'm strictly an adventure planner, no cap. Tap an option below whenever you're ready.",
    hinglish: "Main sirf bookings mein madad karta hoon. Jab ready hon, neeche koi option tap kijiye.",
    hi: "मैं सिर्फ़ बुकिंग में मदद करता हूँ। जब तैयार हों, नीचे कोई विकल्प चुनिए।",
  },
  clarify: {
    en: "Didn't quite catch that. Which activity, and which date?",
    hinglish: "Samajh nahi aaya. Kaunsi activity, aur kaunsi date?",
    hi: "माफ़ कीजिए, मैं समझ नहीं पाया। कौन सी एक्टिविटी और कौन सी तारीख?",
  },
  fallback: {
    en: "Not 100% sure on that one, so I've flagged it to the operator. They'll get back to you.",
    hinglish: "Iska pakka jawab nahi hai mere paas, maine operator ko flag kar diya. Woh aapse baat karenge.",
    hi: "मैं इसका सही जवाब नहीं दे पाया। मैंने ऑपरेटर को बता दिया है, वे आपसे बात करेंगे।",
  },
  operator_will_confirm: {
    en: "That's not in my data, so I've asked the operator to confirm and get back to you.",
    hinglish: "Mere paas yeh jaankari nahi hai. Maine operator se confirm karke aapko call karne ko kaha hai.",
    hi: "मेरे पास यह जानकारी नहीं है। मैंने ऑपरेटर से कन्फ़र्म करके आपको कॉल करने को कहा है।",
  },
  bookings_only_note: {
    en: "(I can only help with bookings, so I've skipped the other part.)",
    hinglish: "(Main sirf bookings mein madad karta hoon, isliye baaki hissa chhod diya.)",
    hi: "(मैं सिर्फ़ बुकिंग में मदद करता हूँ, इसलिए बाकी हिस्सा छोड़ दिया।)",
  },
};

export function t(key: TemplateKey, lang: Lang): string {
  return templates[key][lang] ?? templates[key].en;
}

/**
 * Returning customer (brief 7.5 "Memory"): greet with what we remember and ask before reusing it.
 * DRAFT wording. Only booking facts from memory, never anything else.
 */
export function welcomeBack(lang: Lang, f: { activity: string | null; date: string | null; people: number | null }): string {
  const parts = [f.activity, f.date, f.people ? `${f.people}` : null];
  if (!parts.some(Boolean)) return t("small_talk", lang);
  const what = [f.activity, f.date && `${f.date}`, f.people && (lang === "hi" ? `${f.people} लोग` : lang === "hinglish" ? `${f.people} log` : `${f.people} people`)].filter(Boolean).join(", ");
  if (lang === "hi") return `फिर से स्वागत है! पिछली बार: ${what}। क्या यही प्लान है?`;
  if (lang === "hinglish") return `Welcome back! Pichhli baar: ${what}. Kya yahi plan hai?`;
  return `Welcome back! Last time: ${what}. Is that still the plan?`;
}
