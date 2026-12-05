"use client";

import Link from "next/link";
import { Chat } from "@/components/chat/Chat";
import type { DeskActivity, DeskRequest } from "@/lib/desk";

/** Travel agency desk: the chat is the main content, with a calm price list and the agency's requests beside it. */

type Operator = { id: string; name: string; location: string };
const STATUS: Record<string, string> = {
  pending_operator: "⏳ Waiting for operator",
  needs_human: "📞 Operator will call",
  ai_resolved: "✓ Answered",
  closed: "✓ Done",
};
const rs = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;

export function AgencyDesk({ activities, operators, requests }: { activities: DeskActivity[]; operators: Operator[]; requests: DeskRequest[] }) {
  return (
    <main className="mx-auto grid max-w-7xl gap-8 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-labelledby="agency-title" className="min-w-0">
        <h1 id="agency-title" className="font-display text-4xl">Group booking assistant</h1>
        <p className="mt-1 text-lg text-slate">Ask about prices, group sizes, free slots and age or weight rules. Seat requests go to the operator to confirm.</p>
        <div className="mt-5 rounded-3xl border-2 border-fg bg-white p-4 sm:p-6">
          <Chat
            operators={operators}
            initialOperator={operators[0]?.id ?? null}
            welcomeBack={null}
            startTyping
            intro="Hello! Tell me the activity, date and group size, for example: rafting for 20 people on 12 December."
          />
        </div>
      </section>

      <aside className="space-y-8">
        <section aria-labelledby="group-reqs">
          <h2 id="group-reqs" className="text-2xl font-semibold">Group requests</h2>
          {requests.length ? (
            <ul className="mt-3 grid gap-2">
              {requests.map((r) => (
                <li key={r.id} className="rounded-xl border-2 border-fg/30 bg-white px-4 py-3">
                  <p className="text-lg font-semibold">{r.title}</p>
                  <p className="text-base text-slate">
                    {r.when} · {STATUS[r.status] ?? r.status}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-lg text-slate">No requests yet.</p>
          )}
          <Link href="/customer/tickets" className="mt-2 inline-flex min-h-12 items-center text-lg underline">
            See all
          </Link>
        </section>

        <section aria-labelledby="rates">
          <h2 id="rates" className="text-2xl font-semibold">Rates per person</h2>
          <ul className="mt-3 divide-y-2 divide-mist rounded-xl border-2 border-fg/30 bg-white">
            {activities.map((a) => (
              <li key={a.id} className="flex items-baseline justify-between gap-3 px-4 py-2 text-base">
                <span className="min-w-0">{a.name}</span>
                <span className="shrink-0 font-semibold">{a.price ? rs(a.price) : "—"}</span>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </main>
  );
}
