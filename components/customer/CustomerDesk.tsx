"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Chat, type ChatHandle } from "@/components/chat/Chat";

/**
 * Customer desk (18–25 crowd). Design from the Lovable prototype; copy is DRAFT (DECISIONS.md).
 * Every "Request" goes through the real AI chat, which only ever requests a seat: the operator confirms.
 */

import type { DeskActivity, DeskRequest } from "@/lib/desk";
type Operator = { id: string; name: string; location: string };

const CHAOS: { label: string; pick: string; line: string }[] = [
  { label: "Chill era 😌", pick: "riverside_camping", line: "Bonfire, river sounds, zero adrenaline. Healing arc unlocked." },
  { label: "Mild spice 🌶️", pick: "rafting_9km", line: "Lowkey the best way to start: splashy, social, not scary." },
  { label: "Send it 🌊", pick: "zipline_flying_fox", line: "Fly over the valley. Screaming is optional but encouraged." },
  { label: "Unhinged (affectionate) 🪂", pick: "giant_swing", line: "Bring a friend, swing together, regret nothing." },
  { label: "Absolute chaos 💀", pick: "bungee_rishikesh", line: "Main character energy at 83 m. Your group chat will hear about this." },
];
const EMOJI: Record<string, string> = {
  rafting_9km: "🌊", kayaking_course: "🛶", cliff_jumping: "🤸", bungee_rishikesh: "🪂", giant_swing: "🎢",
  zipline_flying_fox: "🦅", rock_climbing_rappelling: "🧗", waterfall_rappelling: "💦", riverside_camping: "🏕️", paragliding_bir: "🪁", trek_snow_pass: "🏔️",
};
const BY_CATEGORY: Record<string, string> = { air: "🪂", culture: "🪔", heights: "🧗", land: "🏎️", nature: "🐅", snow: "🏔️", stay: "🏕️", trek: "🥾", water: "🌊" };
const emoji = (a: DeskActivity) => EMOJI[a.id] ?? BY_CATEGORY[a.category] ?? "✨";

const STATUS: Record<string, { text: string; cls: string }> = {
  pending_operator: { text: "⏳ Requested · operator will confirm", cls: "bg-warn text-fg" },
  needs_human: { text: "📞 Operator will call you", cls: "bg-red text-white" },
  ai_resolved: { text: "✓ Answered", cls: "bg-mist text-fg" },
  closed: { text: "✓ Done", cls: "bg-ok text-white" },
};

const rs = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;

export function CustomerDesk({ name, activities, operators, requests }: { name: string | null; activities: DeskActivity[]; operators: Operator[]; requests: DeskRequest[] }) {
  const [chaos, setChaos] = useState(2);
  const chat = useRef<ChatHandle>(null);
  const level = CHAOS[chaos];
  const pick = activities.find((a) => a.id === level.pick) ?? activities[0];

  function request(a: DeskActivity) {
    chat.current?.ask(`I want to book ${a.name}. What slots are free?`, a.operatorId);
    document.getElementById("desk-chat")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <main className="mx-auto grid max-w-7xl gap-8 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
      <div className="min-w-0 space-y-10">
        <section className="rounded-3xl border-2 border-fg bg-hero p-6 text-white pop sm:p-8">
          <p className="text-lg font-semibold">{name ? `Hey ${name.split(" ")[0]} 👋` : "Hey you 👋"}</p>
          <h1 className="mt-1 font-display text-4xl leading-tight sm:text-5xl">Pick your chaos level</h1>
          <p className="mt-2 text-lg">Slide it. We&apos;ll match the vibe. No cap.</p>
          <label htmlFor="chaos" className="mt-6 block text-2xl font-bold">{level.label}</label>
          <input
            id="chaos"
            type="range"
            min={0}
            max={CHAOS.length - 1}
            value={chaos}
            onChange={(e) => setChaos(Number(e.target.value))}
            aria-valuetext={level.label}
            className="mt-3 h-12 w-full cursor-pointer accent-lime"
          />
          {pick && (
            <div key={pick.id} className="mt-5 flex flex-wrap items-center gap-4 rounded-2xl border-2 border-fg bg-white p-4 text-fg animate-pop-in">
              <span className="text-5xl" aria-hidden="true">{emoji(pick)}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold uppercase tracking-wide text-slate">Your match</p>
                <p className="text-2xl font-bold">
                  {pick.name}
                  {pick.price ? ` · ${rs(pick.price)}` : ""}
                </p>
                <p className="text-lg">{level.line}</p>
              </div>
              <button type="button" onClick={() => request(pick)} className="min-h-14 rounded-xl border-2 border-fg bg-lime px-5 text-lg font-bold text-fg pop active:translate-x-1 active:translate-y-1 active:shadow-none">
                Request this
              </button>
            </div>
          )}
        </section>

        <section aria-labelledby="menu">
          <h2 id="menu" className="font-display text-3xl">The menu 🍽️</h2>
          <p className="mt-1 text-lg text-slate">Real prices, per person. Tap one and the AI asks the operator for you.</p>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {activities.map((a) => (
              <li key={a.id} className="flex flex-col rounded-3xl border-2 border-fg bg-white p-5 transition-transform hover:-translate-y-1 hover:pop">
                <span className="w-fit text-5xl hover-wiggle" aria-hidden="true">{emoji(a)}</span>
                <h3 className="mt-2 text-xl font-bold">{a.name}</h3>
                <p className="text-base text-slate">{a.location}</p>
                {a.rule && <p className="mt-1 text-base text-slate">{a.rule}</p>}
                <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                  {a.price ? <span className="rounded-full border-2 border-fg bg-lime px-3 py-1 font-bold">{rs(a.price)}</span> : <span />}
                  <button type="button" onClick={() => request(a)} className="min-h-12 rounded-xl bg-fg px-4 text-lg font-semibold text-bg hover:bg-teal">
                    Request slot
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="mine">
          <h2 id="mine" className="font-display text-3xl">My requests</h2>
          <p className="mt-1 text-lg text-slate">The AI sends requests. Only the operator can confirm. That&apos;s the deal 🤝</p>
          {requests.length ? (
            <ul className="mt-4 grid gap-3">
              {requests.map((r) => {
                const st = STATUS[r.status] ?? STATUS.ai_resolved;
                return (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-fg bg-white px-4 py-3">
                    <div>
                      <p className="text-lg font-semibold">{r.title}</p>
                      <p className="text-base text-slate">{r.when}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-base font-bold ${st.cls}`}>{st.text}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl border-2 border-dashed border-fg/40 p-5 text-lg">Nothing yet. Your future self is waiting for a story 👀</p>
          )}
          <Link href="/customer/tickets" className="mt-3 inline-flex min-h-12 items-center text-lg font-semibold underline">
            See all requests
          </Link>
        </section>
      </div>

      <a href="#desk-chat" className="fixed right-4 bottom-4 z-20 inline-flex min-h-14 items-center gap-2 rounded-full border-2 border-fg bg-lime px-5 text-lg font-bold text-fg pop lg:hidden">
        💬 Ask the AI
      </a>

      <aside id="desk-chat" aria-label="Chat with the OkGhumo AI" className="min-w-0 scroll-mt-20 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
        <div className="rounded-3xl border-2 border-fg bg-bg p-4 pop sm:p-5">
          <Chat
            ref={chat}
            operators={operators}
            initialOperator={operators[0]?.id ?? null}
            welcomeBack={null}
            intro="Yo! I'm your Rishikesh plug 🤙 Ask me prices, slots, or if you're tall enough for the bungee. I'll pass bookings to the operator."
          />
        </div>
      </aside>
    </main>
  );
}
