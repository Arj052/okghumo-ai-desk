"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Chat, type ChatHandle } from "@/components/chat/Chat";
import { media } from "@/lib/design-tokens";
import type { DeskActivity, DeskRequest } from "@/lib/desk";

type Operator = { id: string; name: string; location: string };

const CHAOS: { label: string; pick: string; line: string; thrill: number }[] = [
  { label: "Chill", pick: "riverside_camping", line: "Riverside tents and a bonfire. Zero adrenaline, full reset.", thrill: 20 },
  { label: "Mild", pick: "rafting_9km", line: "The classic first trip: splashy, social, not scary.", thrill: 42 },
  { label: "Spicy", pick: "zipline_flying_fox", line: "Fly across the valley. Screaming optional.", thrill: 65 },
  { label: "Wild", pick: "giant_swing", line: "Swing out over the gorge with a friend.", thrill: 84 },
  { label: "Full send", pick: "bungee_rishikesh", line: "83 metres. The group chat will hear about this one.", thrill: 100 },
];

const STATUS: Record<string, { text: string; cls: string }> = {
  pending_operator: { text: "Requested, operator will confirm", cls: "border-amber-200 bg-amber-50 text-amber-700" },
  needs_human: { text: "Operator will call you", cls: "border-rose-border bg-rose-soft text-red" },
  ai_resolved: { text: "Answered", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  closed: { text: "Done", cls: "border-border bg-mist text-slate" },
};

const ACTIVITY_IMG: Record<string, string> = {
  rafting_9km: media.tourKayak,
  kayaking_course: media.tourKayak,
  cliff_jumping: media.tourLofoten,
  bungee_rishikesh: media.tourRidge,
  giant_swing: media.tourTraverse,
  zipline_flying_fox: media.tourVoyage,
  rock_climbing_rappelling: media.tourRidge,
  waterfall_rappelling: media.tourLofoten,
  riverside_camping: media.tourAurora,
  ganga_aarti: media.ctaDusk,
  paragliding_bir: media.tourVoyage,
};

const rs = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;

export function CustomerDesk({ name, activities, operators, requests }: { name: string | null; activities: DeskActivity[]; operators: Operator[]; requests: DeskRequest[] }) {
  const [chaos, setChaos] = useState(2);
  const chat = useRef<ChatHandle>(null);
  const level = CHAOS[chaos];
  const pick = activities.find((a) => a.id === level.pick) ?? activities[0];

  const chartData = activities
    .filter((a) => a.price && a.price > 0)
    .slice(0, 6)
    .map((a) => ({
      name: a.name.split(" ").slice(0, 2).join(" "),
      fullName: a.name,
      price: a.price ?? 0,
      isSelected: a.id === pick?.id,
    }));

  function request(a: DeskActivity) {
    chat.current?.ask(`I want to book ${a.name}. What slots are free?`, a.operatorId);
    document.getElementById("desk-chat")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <main className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
      <div className="min-w-0 space-y-10">
        {/* Clean Thrill-Meter Hero */}
        <section className="rounded-3xl border border-border bg-bg-soft p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="label text-red">{name ? `Hey ${name.split(" ")[0]}` : "Adventure Finder"}</p>
              <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">
                How much <span className="text-red">chaos</span> today?
              </h1>
              <p className="mt-1.5 text-base text-slate">Move the slider and we&apos;ll suggest the right trip.</p>
            </div>
            <div className="rounded-2xl border border-border bg-white px-4 py-2.5 text-right">
              <p className="font-mono text-[11px] uppercase tracking-wider text-slate">Thrill Level</p>
              <p className="font-display text-lg font-bold text-red">{level.label} · {level.thrill}%</p>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex justify-between text-xs font-semibold text-slate">
              {CHAOS.map((c, idx) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setChaos(idx)}
                  className={`transition-colors ${idx === chaos ? "font-bold text-red" : "hover:text-fg"}`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <input
              id="chaos"
              type="range"
              min={0}
              max={CHAOS.length - 1}
              value={chaos}
              onChange={(e) => setChaos(Number(e.target.value))}
              aria-label="Thrill level"
              aria-valuetext={level.label}
              className="mt-2 h-3 w-full cursor-pointer accent-red"
            />
          </div>

          {pick && (
            <div key={pick.id} className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-white p-4 sm:p-5 animate-pop-in">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ACTIVITY_IMG[pick.id] ?? media.tourKayak}
                  alt={pick.name}
                  className="hidden size-16 shrink-0 rounded-xl object-cover sm:block"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate">Suggested · {pick.location}</p>
                  <p className="mt-0.5 font-display text-xl font-bold text-fg">
                    {pick.name}
                    {pick.price ? <span className="ml-2 font-mono text-base text-red">{rs(pick.price)}</span> : ""}
                  </p>
                  <p className="mt-0.5 text-sm text-slate">{level.line}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => request(pick)}
                className="min-h-11 rounded-full bg-red px-6 text-sm font-semibold text-white transition-all hover:brightness-105"
              >
                Request this →
              </button>
            </div>
          )}
        </section>

        {/* Visual Graph: Price Comparison */}
        {chartData.length > 0 && (
          <section aria-labelledby="compare-chart" className="rounded-2xl border border-border bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="compare-chart" className="font-display text-xl font-bold text-fg">Price Comparison</h2>
                <p className="text-sm text-slate">Per-person rates — your current pick is highlighted.</p>
              </div>
              <span className="rounded-full border border-border bg-mist px-3 py-1 font-mono text-xs text-slate">INR / person</span>
            </div>
            <div className="mt-4 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, bottom: 0, left: -10 }} barCategoryGap="24%">
                  <XAxis dataKey="name" stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
                  <Tooltip
                    cursor={{ fill: "#FFF8F6" }}
                    formatter={(v) => [rs(Number(v)), "Price"]}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ""}
                    contentStyle={{ borderRadius: "12px", border: "1px solid #E2E8F0", fontSize: "13px" }}
                  />
                  <Bar dataKey="price" radius={[6, 6, 0, 0]} maxBarSize={42} isAnimationActive animationDuration={600}>
                    {chartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.isSelected ? "#E85342" : "#F3B6AE"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Activities Grid with real photography */}
        <section aria-labelledby="menu">
          <div>
            <h2 id="menu" className="font-display text-2xl font-bold text-fg">Activities</h2>
            <p className="mt-1 text-sm text-slate">Prices per person. Tap one to check live slots in chat.</p>
          </div>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2">
            {activities.map((a) => (
              <li
                key={a.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-border hover:shadow-md"
              >
                <div className="relative h-36 w-full overflow-hidden bg-mist">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ACTIVITY_IMG[a.id] ?? media.tourKayak}
                    alt={a.name}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-3 right-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-medium text-fg">
                    {a.location}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-lg font-bold text-fg transition-colors group-hover:text-red">{a.name}</h3>
                  {a.rule && <p className="mt-1.5 text-sm text-slate">{a.rule}</p>}
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-4 mt-4">
                    {a.price ? <span className="font-mono text-base font-bold text-fg">{rs(a.price)}</span> : <span />}
                    <button
                      type="button"
                      onClick={() => request(a)}
                      className="min-h-10 rounded-full border border-rose-border bg-rose-soft px-4 text-sm font-semibold text-red transition-colors hover:bg-red hover:text-white"
                    >
                      Check slots
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* My Requests */}
        <section aria-labelledby="mine" className="rounded-2xl border border-border bg-white p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="mine" className="font-display text-xl font-bold text-fg">My requests</h2>
              <p className="mt-0.5 text-sm text-slate">The assistant sends requests. The operator confirms them.</p>
            </div>
            <Link href="/customer/tickets" className="text-sm font-semibold text-red hover:underline">
              See all →
            </Link>
          </div>
          {requests.length ? (
            <ul className="mt-4 grid gap-3">
              {requests.map((r) => {
                const st = STATUS[r.status] ?? STATUS.ai_resolved;
                return (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-mist/40 px-4 py-3">
                    <div>
                      <p className="text-base font-semibold text-fg">{r.title}</p>
                      <p className="text-xs text-slate">{r.when}</p>
                    </div>
                    <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${st.cls}`}>{st.text}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate">No requests yet.</p>
          )}
        </section>
      </div>

      <a href="#desk-chat" className="fixed right-4 bottom-4 z-20 inline-flex min-h-12 items-center rounded-full bg-red px-5 text-sm font-semibold text-white shadow-lg lg:hidden">
        Ask the assistant
      </a>

      <aside id="desk-chat" aria-label="Chat with the OkGhumo AI" className="min-w-0 scroll-mt-20 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
        <div className="rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5">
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
