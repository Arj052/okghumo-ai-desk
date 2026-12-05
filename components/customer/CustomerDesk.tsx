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
  { label: "Chill", pick: "riverside_camping", line: "Riverside tents and a bonfire. Zero adrenaline, full reset." },
  { label: "Mild", pick: "rafting_9km", line: "The classic first trip: splashy, social, not scary." },
  { label: "Spicy", pick: "zipline_flying_fox", line: "Fly across the valley. Screaming optional." },
  { label: "Wild", pick: "giant_swing", line: "Swing out over the gorge with a friend." },
  { label: "Full send", pick: "bungee_rishikesh", line: "83 metres. The group chat will hear about this one." },
];
const STATUS: Record<string, { text: string; cls: string }> = {
  pending_operator: { text: "Requested, operator will confirm", cls: "bg-warn text-fg" },
  needs_human: { text: "Operator will call you", cls: "bg-red text-white" },
  ai_resolved: { text: "Answered", cls: "bg-mist text-fg" },
  closed: { text: "Done", cls: "bg-ok text-white" },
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
        <section className="rounded-2xl bg-fg p-6 text-bg sm:p-8">
          <p className="text-base text-bg/70">{name ? `Hey ${name.split(" ")[0]}` : "Hey"}</p>
          <h1 className="mt-1 font-display text-4xl leading-tight sm:text-5xl">How much chaos today?</h1>
          <p className="mt-2 text-lg text-bg/80">Move the slider and we&apos;ll suggest something.</p>
          <label htmlFor="chaos" className="mt-6 block text-xl font-semibold text-lime">{level.label}</label>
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
            <div key={pick.id} className="mt-5 flex flex-wrap items-center gap-4 rounded-xl bg-bg p-4 text-fg animate-pop-in">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate">Suggested</p>
                <p className="text-2xl font-bold">
                  {pick.name}
                  {pick.price ? ` · ${rs(pick.price)}` : ""}
                </p>
                <p className="text-lg">{level.line}</p>
              </div>
              <button type="button" onClick={() => request(pick)} className="min-h-12 rounded-lg bg-fg px-5 text-lg font-semibold text-bg hover:bg-teal">
                Request this
              </button>
            </div>
          )}
        </section>

        <section aria-labelledby="menu">
          <h2 id="menu" className="font-display text-3xl">Activities</h2>
          <p className="mt-1 text-lg text-slate">Prices per person. Tap one and the assistant checks slots for you.</p>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {activities.map((a) => (
              <li key={a.id} className="flex flex-col rounded-xl border border-fg/20 bg-white p-5 hover:border-fg">
                <h3 className="text-xl font-semibold">{a.name}</h3>
                <p className="text-base text-slate">{a.location}</p>
                {a.rule && <p className="mt-1 text-base text-slate">{a.rule}</p>}
                <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                  {a.price ? <span className="text-lg font-semibold">{rs(a.price)}</span> : <span />}
                  <button type="button" onClick={() => request(a)} className="min-h-11 rounded-lg border-2 border-fg px-4 text-base font-semibold hover:bg-fg hover:text-bg">
                    Check slots
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="mine">
          <h2 id="mine" className="font-display text-3xl">My requests</h2>
          <p className="mt-1 text-lg text-slate">The assistant sends requests. The operator confirms them.</p>
          {requests.length ? (
            <ul className="mt-4 grid gap-3">
              {requests.map((r) => {
                const st = STATUS[r.status] ?? STATUS.ai_resolved;
                return (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-fg/20 bg-white px-4 py-3">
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
            <p className="mt-4 text-lg text-slate">No requests yet.</p>
          )}
          <Link href="/customer/tickets" className="mt-3 inline-flex min-h-12 items-center text-lg font-semibold underline">
            See all requests
          </Link>
        </section>
      </div>

      <a href="#desk-chat" className="fixed right-4 bottom-4 z-20 inline-flex min-h-14 items-center rounded-full bg-fg px-6 text-lg font-semibold text-bg shadow-lg lg:hidden">
        Ask the assistant
      </a>

      <aside id="desk-chat" aria-label="Chat with the OkGhumo AI" className="min-w-0 scroll-mt-20 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
        <div className="rounded-2xl border border-fg/20 bg-white p-4 sm:p-5">
          <Chat
            ref={chat}
            operators={operators}
            initialOperator={operators[0]?.id ?? null}
            welcomeBack={null}
            intro="Hi! Ask about prices, free slots, or age and weight rules. You can type or tap the mic."
          />
        </div>
      </aside>
    </main>
  );
}
