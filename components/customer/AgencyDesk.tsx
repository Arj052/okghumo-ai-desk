"use client";

import Link from "next/link";
import { Chat } from "@/components/chat/Chat";
import type { DeskActivity, DeskRequest } from "@/lib/desk";

/** Travel agency desk: the chat is the main content, with a calm price list and the agency's requests beside it. */

type Operator = { id: string; name: string; location: string };
const STATUS: Record<string, { text: string; cls: string }> = {
  pending_operator: { text: "Waiting for operator", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  needs_human: { text: "Operator will call", cls: "bg-rose-soft text-red border-rose-border" },
  ai_resolved: { text: "Answered", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  closed: { text: "Done", cls: "bg-mist text-slate border-border" },
};
const rs = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;

export function AgencyDesk({ activities, operators, requests }: { activities: DeskActivity[]; operators: Operator[]; requests: DeskRequest[] }) {
  return (
    <main className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-labelledby="agency-title" className="min-w-0">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-border bg-rose-soft px-3 py-1 text-xs font-semibold text-red">
          Travel Agency Desk
        </span>
        <h1 id="agency-title" className="mt-2 font-display text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          Group booking assistant
        </h1>
        <p className="mt-1.5 text-base text-slate">
          Ask about prices, group sizes, free slots, and age or weight rules. Seat requests go straight to the operator to confirm.
        </p>
        <div className="mt-5 rounded-2xl border border-border bg-white p-4 shadow-xs sm:p-6">
          <Chat
            operators={operators}
            initialOperator={operators[0]?.id ?? null}
            welcomeBack={null}
            intro="Tell me the activity, date and group size, for example: rafting for 20 people on 12 December. Type or tap the mic."
          />
        </div>
      </section>

      <aside className="space-y-6">
        <section aria-labelledby="group-reqs" className="rounded-2xl border border-border bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 id="group-reqs" className="font-display text-lg font-bold text-fg">Group requests</h2>
            <Link href="/customer/tickets" className="text-sm font-semibold text-red hover:underline">
              See all
            </Link>
          </div>
          {requests.length ? (
            <ul className="mt-3 grid gap-2.5">
              {requests.map((r) => {
                const st = STATUS[r.status] ?? { text: r.status, cls: "bg-mist text-slate border-border" };
                return (
                  <li key={r.id} className="rounded-xl border border-border bg-mist/40 px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-fg">{r.title}</p>
                      <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.text}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate">{r.when}</p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate">No requests yet.</p>
          )}
        </section>

        <section aria-labelledby="rates" className="rounded-2xl border border-border bg-white p-5 shadow-xs">
          <h2 id="rates" className="font-display text-lg font-bold text-fg">Rates per person</h2>
          <ul className="mt-3 divide-y divide-border">
            {activities.map((a) => (
              <li key={a.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0 font-medium text-fg">{a.name}</span>
                <span className="shrink-0 font-mono font-semibold text-red">{a.price ? rs(a.price) : "—"}</span>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </main>
  );
}
