// Runs many real customer messages through the real AI (no DB, no sign-in) and prints each reply.
// npx tsx --env-file=.env.local scripts/dev/chat-bench.ts [channel] [filter]
import { modelFor } from "../../lib/ai/adapters";
import { runTurn } from "../../lib/ai/pipeline";
import { routeOperator } from "../../lib/ai/route";
import { activities, DEMO_TODAY, generateSlots } from "../../lib/data/seed";
import { MemoryStore } from "../../lib/tools/store";
import type { ChatModel } from "../../lib/ai/llm";
import { parseExtraction } from "../../lib/ai/schema";

const CASES: string[] = [
  "Hi! Me and my 3 friends are coming to Rishikesh next weekend for a bachelor trip. We've done some trekking before but never rafting. Can you tell us how much the 9 km rafting costs for 4 people, what time slots are there on Saturday, and is there any age or weight limit? Also one of us is 105 kg, is that a problem?",
  "My son is 12, can he do river rafting?",
  "Meri beti 10 saal ki hai, bungee kar sakti hai kya?",
  "my kid is under 14, can he go rafting?",
  "Hello, we are a family of five planning a December holiday to Goa. My husband loves the sea and I wanted to surprise him with scuba diving, but we also have two teenagers aged 15 and 17 and my mother who is 62. Which of you does scuba in Goa, how much does it cost per person, and can my mother join or should she just do snorkelling instead?",
  "bhai kal subah rafting ka slot hai kya 2 log ke liye, kitna lagega total?",
  "मुझे पैराग्लाइडिंग करनी है बीर में, कितने का है और वजन की कोई सीमा है क्या?",
  "Can I do skydiving in Mysore and what is the price? Also do you guys do hot air balloon?",
  "We are 6 college students, budget is tight, around 2000 each. Want something adventurous in Rishikesh for one day, maybe rafting plus cliff jumping, or bungee if possible. What would you suggest, what's the total, and do you give a student discount?",
  "I booked rafting for tomorrow 10 but it might rain heavily, can I reschedule to Sunday without charges?",
  "What's the cancellation policy if I cancel 12 hours before?",
  "I have asthma, is scuba safe for me?",
  "Who won the cricket match yesterday?",
  "Andaman scuba ke liye swimming aani zaroori hai kya? Mujhe swimming nahi aati",
  "Is camel safari in Jaisalmer good at sunset? How long does it last and what does it cost for a couple?",
  "Kayaking course for my 14 year old nephew, possible?",
  "can my 70 year old dad do the giant swing",
  "ATV trail for me and my 15 year old son, both of us?",
  "Book 3 seats for rafting on Saturday at 10 am please, names Rahul, Priya and Aman",
  "I want to plan a full week trip across India: rafting in Rishikesh, paragliding in Bir, scuba in Andaman and a camel safari in Jaisalmer. Can you give me the price of each and tell me which ones need advance booking or have any medical restrictions? We're two adults aged 28 and 30, both healthy and can swim.",
  "hey whats the price of bungy jumping n is there any wieght limit",
  "paragliding bir billing kal ke liye 3 log hai kitna total hoga aur kitne baje slot hai",
  "can i do surfing in varkala i dont know how to swim properly",
  "Mera 16 saal ka beta hai aur hum dono ATV trail karna chahte hain Jaipur mein, kya ho sakta hai?",
  "I am 48 years old and weigh 95 kg, can I do the bungee jump?",
  "is go karting allowed for an 11 year old",
  "what activities do you have in kerala",
  "houseboat in alleppey for a couple how much",
  "my daughter is 8 can she do the hot air balloon with us",
  "I want to do skiing in manali this weekend, is it open?",
  "Can you book stargazing and dune bashing for tonight for 4 people?",
  "We are 10 people from an office team, can we do paintball in Jaipur on 12 Dec, and is there a group rate?",
  "snorkelling vs scuba which one is easier for a first timer, prices?",
  "hello",
  "Yaar humara group 5 logon ka hai, Rishikesh mein rafting aur camping dono karna hai 6 Dec ko, rafting subah aur camping raat ko. Sab 20 se 25 saal ke hain. Total kitna banega dono ka aur koi weight limit hai kya?",
  "compare: rafting vs bungee in Rishikesh, which is cheaper and what are the age limits?",
  "compare: snorkelling vs scuba which one is easier for a first timer, prices?",
  "compare: Bungee ya giant swing, dono mein kya difference hai aur kaunsa sasta hai?",
  "compare: Is paragliding in Bir cheaper than skydiving in Jaipur? Which one takes longer?",
  "compare: my son is 13, should we do kayaking or rafting? compare both for him",
  "compare: ATV trail or go karting, which is better for a 15 year old and what do they cost?",
  "compare: पैराग्लाइडिंग और बंजी में से कौन सस्ता है?",
  "compare: I weigh 105 kg, which can I do, bungee or rafting?",
  "compare: Do I need to know swimming for surfing or scuba? Compare both",
  "compare: rafting vs bungee refund policy if I cancel, which is better?",
  "compare: For 4 people what's the total for rafting vs paragliding?",
  "compare: camel safari vs hot air balloon in Jaipur, what do I need to carry, ID or anything?",
  "compare: Rafting aur kayaking mein weather kharab ho toh kya hota hai, dono compare karo",
  "compare: houseboat or bamboo rafting in Kerala for a family, differences?",
];

async function one(text: string, channel: "text" | "voice") {
  const op = routeOperator(text, "op_ganga", activities);
  const store = new MemoryStore({ slots: generateSlots(), conversations: [{ id: "c", customer_id: "u", operator_id: op, channel, out_of_scope_streak: 0 }] });
  const fails: string[] = [];
  const t0 = Date.now();
  try {
    const inner = modelFor(channel, (e) => fails.push(e instanceof Error ? e.message.slice(0, 60) : "x"))!;
    const trace: unknown[] = [];
    const model: ChatModel = { provider: inner.provider, complete: async (req) => { try { const r = await inner.complete(req); trace.push(req.json ? { x: parseExtraction(r.text) ?? `BAD ${r.text.slice(0, 300)}` } : { compose: r.text.slice(0, 200) }); return r; } catch (e) { trace.push({ err: String(e).slice(0, 200) }); throw e; } } };
    const logs: unknown[] = [];
    const r = await runTurn({ store, model, activities, today: DEMO_TODAY, log: (ev, d) => logs.push({ ev, d }) }, { conversation_id: "c", text, channel });
    if (process.env.TRACE) Object.assign(r, { trace, logs });
    return { text, op, ms: Date.now() - t0, ...(process.env.TRACE ? { trace, logs } : {}), route: r.route, template: r.template ?? null, ticket: r.ticket ? `${r.ticket.type}/${r.ticket.status}` : null, reply: r.reply, fails };
  } catch (e) {
    return { text, op, ms: Date.now() - t0, error: e instanceof Error ? e.message : String(e), fails };
  }
}

async function main() {
  const channel = (process.argv[2] as "text" | "voice") ?? "text";
  const filter = process.argv[3];
  const list = filter ? CASES.filter((c, i) => String(i) === filter || c.includes(filter)) : CASES;
  // CONC=5 runs five at a time (a demo with a few people); default is all at once (a stress test).
  const conc = Number(process.env.CONC ?? list.length);
  const out: Awaited<ReturnType<typeof one>>[] = [];
  for (let i = 0; i < list.length; i += conc) out.push(...(await Promise.all(list.slice(i, i + conc).map((t) => one(t, channel)))));
  for (const o of out) console.log(JSON.stringify(o, null, 1), "\n");
}
main();
