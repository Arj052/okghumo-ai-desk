"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ticketAction, type ActionState } from "@/lib/dashboard/actions";
import type { DashTicket } from "@/lib/dashboard/data";
import { opLabels, type OpLang } from "@/lib/dashboard/labels";
import { StatusChip } from "./StatusChip";

const inr = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;

export function TicketCard({ ticket, lang, actions }: { ticket: DashTicket; lang: OpLang; actions: boolean }) {
  const labels = opLabels[lang];
  const [state, action, pending] = useActionState<ActionState, FormData>(ticketAction, null);
  // Show the stamp at once on success; the server refresh then moves the card to "Handled".
  const decision = (state?.ok && state.action) || ticket.decision;
  const fresh = Boolean(state?.ok && state.action);
  const time = new Date(ticket.created_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

  return (
    <li className={`relative overflow-hidden rounded-2xl border p-5 shadow-xs transition-all hover:shadow-sm ${decision && decision !== "callback" ? "border-border bg-mist/40" : "border-border bg-white"}`}>
      {decision && <Stamp decision={decision} lang={lang} fresh={fresh} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusChip status={ticket.status} label={labels.status[ticket.status]} />
          <span className="text-base font-semibold text-fg">{labels.type[ticket.type]}</span>
          {ticket.activity_name && <span className="text-base text-slate">· {ticket.activity_name}</span>}
        </div>
        <span className="font-mono text-xs text-slate">{time}</span>
      </div>

      <p className="mt-3 text-lg font-medium leading-snug text-fg">{ticket.summary}</p>
      <dl className="mt-3 grid gap-1.5 text-sm text-fg sm:text-base">
        {ticket.customer_id && (
          <div className="flex flex-wrap gap-1.5">
            <dt className="font-semibold text-slate">{labels.customerSaid}:</dt>
            <dd>
              <Link href={`/operator?customer=${encodeURIComponent(ticket.customer_id)}`} className="font-medium text-red underline-offset-2 hover:underline" scroll={false}>
                {ticket.customer_name ?? ticket.customer_id}
              </Link>
              {ticket.customer_words && <span className="text-slate"> — “{ticket.customer_words}”</span>}
            </dd>
          </div>
        )}
        {ticket.ai_said && (
          <div className="flex flex-wrap gap-1.5">
            <dt className="font-semibold text-slate">{labels.aiTold}:</dt>
            <dd className="text-slate">“{ticket.ai_said}”</dd>
          </div>
        )}
        {ticket.amount_at_stake_inr > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <dt className="font-semibold text-slate">{labels.amount}:</dt>
            <dd className="font-semibold text-fg">{inr(ticket.amount_at_stake_inr)}</dd>
          </div>
        )}
        {ticket.due_note && <p className="mt-1 font-semibold text-red">📞 {ticket.due_note}</p>}
      </dl>

      {actions && ticket.status !== "closed" && ticket.status !== "ai_resolved" && (!decision || decision === "callback") && (
        <form action={action} className="mt-4 grid gap-3 border-t border-border pt-4">
          <input type="hidden" name="ticket_id" value={ticket.id} />
          <label className="grid gap-1 text-sm font-medium text-slate">
            {labels.note}
            <input name="note" maxLength={500} className="min-h-10 rounded-xl border border-border bg-mist/40 px-3 text-base text-fg outline-none focus:border-red focus:bg-white" />
          </label>
          <div className="flex flex-wrap gap-2">
            <ActionButton name="approve" label={`✓ ${labels.approve}`} disabled={pending} primary />
            {decision !== "callback" && <ActionButton name="callback" label={`📞 ${labels.callBack}`} disabled={pending} />}
            <ActionButton name="decline" label={`✕ ${labels.decline}`} disabled={pending} />
            <ActionButton name="done" label={`☑ ${labels.markDone}`} disabled={pending} />
          </div>
          {state && !state.ok && <p className="text-sm font-semibold text-red" role="alert">{labels.error}</p>}
        </form>
      )}
    </li>
  );
}

const STAMP = {
  en: { approve: "Accepted", decline: "Rejected", callback: "We'll see to it later", done: "Done" },
  hi: { approve: "मंज़ूर", decline: "रिजेक्ट", callback: "बाद में देखेंगे", done: "पूरा" },
} as const;

function Stamp({ decision, lang, fresh }: { decision: keyof (typeof STAMP)["en"]; lang: OpLang; fresh: boolean }) {
  const tone = decision === "approve" ? "border-emerald-600 text-emerald-700" : decision === "decline" ? "border-red text-red" : decision === "callback" ? "border-amber-600 text-amber-700" : "border-slate text-slate";
  return (
    <span role="status" className={`okg-stamp pointer-events-none absolute right-4 top-12 z-10 rotate-[-8deg] rounded-lg border-[3px] bg-white/85 px-3 py-1 font-display text-lg font-extrabold uppercase tracking-wider ${tone} ${fresh ? "okg-stamp-in" : ""}`}>
      {STAMP[lang][decision]}
    </span>
  );
}

function ActionButton({ name, label, disabled, primary }: { name: string; label: string; disabled: boolean; primary?: boolean }) {
  return (
    <button
      type="submit"
      name="action"
      value={name}
      disabled={disabled}
      className={`min-h-11 rounded-full px-4 text-sm font-semibold transition-all disabled:opacity-50 ${primary ? "bg-red text-white shadow-xs hover:brightness-105" : "border border-border bg-white text-fg hover:bg-mist"}`}
    >
      {label}
    </button>
  );
}
