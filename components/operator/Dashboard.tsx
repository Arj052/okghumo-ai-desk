import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { setOperatorLang } from "@/lib/dashboard/actions";
import { loadDashboard, type DashTicket } from "@/lib/dashboard/data";
import { opLabels, type OpLabels } from "@/lib/dashboard/labels";
import { briefing } from "@/lib/dashboard/assistant";
import { CancelSlotForm } from "./CancelSlotForm";
import { OperatorAssistant } from "./OperatorAssistant";
import { AssistantDock } from "./AssistantDock";
import { Charts } from "./Charts";
import { LiveRefresh } from "./LiveRefresh";
import { TicketCard } from "./TicketCard";

const inr = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;
const FILTERS = ["all", "ai", "waiting", "now", "money"] as const;
type Filter = (typeof FILTERS)[number];

function hour12(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "operator" || !user.operatorId) redirect("/welcome?next=/operator");
  const sp = await searchParams;
  const lang = (await cookies()).get("okg_op_lang")?.value === "hi" ? "hi" : "en";
  const L = opLabels[lang];
  const filter: Filter = FILTERS.includes(sp.filter as Filter) ? (sp.filter as Filter) : "all";
  const customerId = typeof sp.customer === "string" ? sp.customer : null;
  const d = await loadDashboard(user.operatorId, customerId);

  // Tickets the operator already acted on (approve, reject, call back, done) go to "Handled" at the bottom.
  const needsNow = d.tickets.filter((t) => t.status === "needs_human" && !t.decision);
  const waiting = d.tickets.filter((t) => t.status === "pending_operator" && !t.decision);
  const handled = d.tickets.filter((t) => t.decision).sort((a, b) => (a.decision === "callback" ? -1 : 0) - (b.decision === "callback" ? -1 : 0));
  const filtered = filterTickets(d.tickets, filter);

  return (
    <main className="mx-auto grid max-w-7xl gap-8 px-4 py-8 text-fg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-fg sm:text-4xl">{L.title}</h1>
          <p className="mt-1 text-lg font-medium text-fg">{d.operatorName}</p>
          <p className="text-sm text-slate">{L.simulated}</p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <LiveRefresh operatorId={user.operatorId} labels={{ live: L.live, connecting: L.connecting, lastUpdated: L.lastUpdated }} />
          <form action={setOperatorLang} className="flex rounded-full border border-border bg-mist p-0.5" aria-label="Language">
            {(["en", "hi"] as const).map((l) => (
              <button key={l} name="lang" value={l} aria-pressed={lang === l} className={`min-h-9 rounded-full px-4 text-sm font-semibold transition-colors ${lang === l ? "bg-white text-fg shadow-xs" : "text-slate hover:text-fg"}`}>
                {l === "en" ? "English" : "हिंदी"}
              </button>
            ))}
          </form>
        </div>
      </div>

      {/* Today at a glance: each count filters the list */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <NumberCard href="now" active={filter === "now"} label={L.cards.now} value={String(d.counts.now)} icon="!" tone="red" />
        <NumberCard href="waiting" active={filter === "waiting"} label={L.cards.waiting} value={String(d.counts.waiting)} icon="⏳" tone="amber" />
        <NumberCard href="ai" active={filter === "ai"} label={L.cards.ai} value={String(d.counts.ai)} icon="✓" tone="green" />
        <NumberCard href="money" active={filter === "money"} label={L.cards.money} value={inr(d.counts.money)} icon="₹" />
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_25rem]">
        {/* Left: the work — requests to approve, then today's slots */}
        <div className="grid gap-8">
          {filter === "all" ? (
            <>
              <TicketList title={`! ${L.needsNow}`} tickets={needsNow} labels={L} lang={lang} tone="red" />
              <TicketList title={`⏳ ${L.waitingList}`} tickets={waiting} labels={L} lang={lang} tone="amber" />
              {handled.length > 0 && <TicketList title={lang === "hi" ? "✓ निपटाए गए" : "✓ Handled"} tickets={handled.slice(0, 20)} labels={L} lang={lang} tone="plain" />}
            </>
          ) : (
            <TicketList title={filterTitle(filter, L)} tickets={filtered} labels={L} lang={lang} tone="plain" showAll />
          )}

          <section className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-fg">{L.slots}</h2>
              <CancelSlotForm slots={d.slots} lang={lang} />
            </div>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {d.slots.map((s) => (
                <li key={s.id} className={`rounded-2xl border p-4 ${s.status === "cancelled" ? "border-rose-border bg-rose-soft" : s.status === "full" ? "border-border bg-mist" : "border-border bg-white"}`}>
                  <p className="font-display text-xl font-bold text-fg">{hour12(s.time)}</p>
                  <p className="text-sm text-slate">{s.activity_name}</p>
                  <p className={`mt-2 text-sm font-semibold ${s.status === "cancelled" ? "text-red" : s.status === "full" || s.seats_left === 0 ? "text-slate" : "text-ok"}`}>
                    {s.status === "cancelled" ? `✕ ${L.cancelled}` : s.status === "full" || s.seats_left === 0 ? `■ ${L.full}` : `● ${L.seatsLeft(s.seats_left)}`}
                  </p>
                  {s.reason && <p className="mt-1 text-xs text-slate">{s.reason}</p>}
                  {s.guests_to_move > 0 && <p className="mt-1 text-xs font-semibold text-red">⚠ {L.guestsToMove(s.guests_to_move)}</p>}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Right: the assistant stays in view while you work */}
        <div className="lg:sticky lg:top-24">
          <AssistantDock label={lang === "hi" ? "AI सहायक" : "Ask assistant"}>
            <OperatorAssistant key={lang} lang={lang} briefing={briefing(d, lang)} />
          </AssistantDock>
        </div>
      </div>

      {/* Extra detail, out of the way until asked for */}
      <details className="rounded-2xl border border-border bg-white p-5 [&[open]>summary]:mb-5">
        <summary className="min-h-10 cursor-pointer content-center font-display text-xl font-bold text-fg">{lang === "hi" ? "आँकड़े, चार्ट और वादे" : "Numbers, charts and promises"}</summary>
        <div className="grid gap-6">
          <p className="text-lg leading-snug text-fg">{L.awaySummary(hour12(d.since), d.counts.total, d.counts.ai, d.counts.waiting, d.counts.now, inr(d.counts.money))}</p>
          <Charts charts={d.charts} lang={lang} />
          <p className="text-sm text-slate">↩ {L.redirected(d.redirected)}</p>
          <section>
            <h2 className="font-display text-xl font-bold text-fg">{L.promises}</h2>
            {d.promises.length ? (
              <ul className="mt-3 grid gap-2.5 text-base">
                {d.promises.map((p, i) => (
                  <li key={`${p.ticket_id}-${i}`} className="flex flex-wrap items-center gap-3 border-t border-border pt-2.5">
                    <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${p.done ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
                      {p.done ? `✓ ${L.done}` : `⏳ ${L.open}`}
                    </span>
                    <span className="text-fg">{p.text}</span>
                    {p.customer_name && <span className="text-slate">· {p.customer_name}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-base text-slate">{L.noPromises}</p>
            )}
          </section>
        </div>
      </details>

      {/* 7. Customer drawer */}
      {d.customer && (
        <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto border-l border-border bg-white p-6 shadow-2xl" aria-label={L.customer}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-fg">{d.customer.name ?? d.customer.id}</h2>
            <Link href="/operator" scroll={false} className="min-h-10 content-center rounded-full border border-border px-4 text-sm font-semibold text-fg hover:bg-mist">
              {L.close}
            </Link>
          </div>
          <h3 className="mt-6 text-xl font-semibold">{L.memory}</h3>
          <dl className="mt-2 grid gap-1 text-lg">
            {Object.entries(d.customer.memory).map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="font-semibold">{k.replace(/_/g, " ")}:</dt>
                <dd>{show(v)}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-6 text-xl font-semibold">{L.changes}</h3>
          <ul className="mt-2 grid gap-1 text-lg">
            {d.customer.changes.map((c, i) => (
              <li key={i}>{L.changed(c.field.replace(/_/g, " "), show(c.from), show(c.to), hour12(c.at))}</li>
            ))}
            {!d.customer.changes.length && <li>—</li>}
          </ul>
        </aside>
      )}
    </main>
  );
}

function show(v: unknown): string {
  if (v == null || v === "") return "—";
  if (Array.isArray(v)) return v.map((x) => (typeof x === "object" ? Object.values(x as object).filter((y) => y != null && !(Array.isArray(y) && !y.length)).join(" ") : String(x))).join(", ") || "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function filterTickets(tickets: DashTicket[], f: Filter) {
  switch (f) {
    case "ai":
      return tickets.filter((t) => t.status === "ai_resolved");
    case "waiting":
      return tickets.filter((t) => t.status === "pending_operator");
    case "now":
      return tickets.filter((t) => t.status === "needs_human");
    case "money":
      return tickets.filter((t) => t.amount_at_stake_inr > 0 && (t.status === "pending_operator" || t.status === "needs_human"));
    default:
      return tickets;
  }
}

function filterTitle(f: Filter, L: OpLabels) {
  return f === "ai" ? L.cards.ai : f === "waiting" ? L.cards.waiting : f === "now" ? L.cards.now : f === "money" ? L.cards.money : L.allTickets;
}

function NumberCard({ href, active, label, value, icon, tone }: { href: Filter; active: boolean; label: string; value: string; icon: string; tone?: "green" | "amber" | "red" }) {
  const border = tone === "green" ? "border-emerald-200" : tone === "amber" ? "border-amber-200" : tone === "red" ? "border-rose-border" : "border-border";
  return (
    <Link href={href === "all" ? "/operator" : `/operator?filter=${href}`} scroll={false} aria-current={active ? "true" : undefined} className={`block rounded-2xl border ${border} p-4 shadow-xs transition-all hover:shadow-sm ${active ? "bg-rose-soft ring-2 ring-red/20" : "bg-white hover:bg-mist"}`}>
      <p className="text-sm font-semibold text-slate">
        <span aria-hidden="true">{icon}</span> {label}
      </p>
      <p className="mt-1 font-display text-2xl font-bold text-fg sm:text-3xl">{value}</p>
    </Link>
  );
}

function TicketList({ title, tickets, labels, lang, tone, showAll }: { title: string; tickets: DashTicket[]; labels: OpLabels; lang: "en" | "hi"; tone: "red" | "amber" | "plain"; showAll?: boolean }) {
  const border = tone === "red" ? "border-rose-border bg-rose-soft/30" : tone === "amber" ? "border-amber-200 bg-amber-50/30" : "border-border bg-white";
  return (
    <section className={`rounded-2xl border ${border} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-fg sm:text-2xl">
          {title} <span className="text-slate">({tickets.length})</span>
        </h2>
        {showAll && (
          <Link href="/operator" scroll={false} className="text-sm font-semibold text-red hover:underline">
            {labels.showAll}
          </Link>
        )}
      </div>
      {tickets.length ? (
        <ul className="mt-4 grid gap-4">
          {tickets.map((t) => (
            <TicketCard key={t.id} ticket={t} lang={lang} actions />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-base text-slate">{labels.nothing}</p>
      )}
    </section>
  );
}
