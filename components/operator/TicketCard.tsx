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
  const time = new Date(ticket.created_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

  return (
    <li className="rounded-xl border-2 border-fg bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <StatusChip status={ticket.status} label={labels.status[ticket.status]} />
          <span className="text-lg font-semibold">{labels.type[ticket.type]}</span>
          {ticket.activity_name && <span className="text-lg text-fg/80">· {ticket.activity_name}</span>}
        </div>
        <span className="text-base text-fg/70">{time}</span>
      </div>

      <p className="mt-3 text-xl leading-snug">{ticket.summary}</p>
      <dl className="mt-3 grid gap-2 text-lg">
        {ticket.customer_id && (
          <div className="flex gap-2">
            <dt className="font-semibold">{labels.customerSaid}:</dt>
            <dd>
              <Link href={`/operator?customer=${encodeURIComponent(ticket.customer_id)}`} className="underline" scroll={false}>
                {ticket.customer_name ?? ticket.customer_id}
              </Link>
              {ticket.customer_words && <span className="text-fg/80"> — “{ticket.customer_words}”</span>}
            </dd>
          </div>
        )}
        {ticket.ai_said && (
          <div className="flex gap-2">
            <dt className="font-semibold">{labels.aiTold}:</dt>
            <dd className="text-fg/80">“{ticket.ai_said}”</dd>
          </div>
        )}
        {ticket.amount_at_stake_inr > 0 && (
          <div className="flex gap-2">
            <dt className="font-semibold">{labels.amount}:</dt>
            <dd>{inr(ticket.amount_at_stake_inr)}</dd>
          </div>
        )}
        {ticket.due_note && <p className="font-semibold">📞 {ticket.due_note}</p>}
      </dl>

      {actions && ticket.status !== "closed" && ticket.status !== "ai_resolved" && (
        <form action={action} className="mt-4 grid gap-3">
          <input type="hidden" name="ticket_id" value={ticket.id} />
          <label className="grid gap-1 text-base">
            {labels.note}
            <input name="note" maxLength={500} className="min-h-12 rounded-md border-2 border-fg px-3 text-lg" />
          </label>
          <div className="flex flex-wrap gap-3">
            <ActionButton name="callback" label={`📞 ${labels.callBack}`} disabled={pending} />
            <ActionButton name="approve" label={`✓ ${labels.approve}`} disabled={pending} primary />
            <ActionButton name="decline" label={`✕ ${labels.decline}`} disabled={pending} />
            <ActionButton name="done" label={`☑ ${labels.markDone}`} disabled={pending} />
          </div>
          {state && !state.ok && <p className="text-lg font-semibold text-[#8a1c1c]" role="alert">{labels.error}</p>}
        </form>
      )}
    </li>
  );
}

function ActionButton({ name, label, disabled, primary }: { name: string; label: string; disabled: boolean; primary?: boolean }) {
  return (
    <button
      type="submit"
      name="action"
      value={name}
      disabled={disabled}
      className={`min-h-14 rounded-lg border-2 border-fg px-5 text-lg font-semibold disabled:opacity-50 ${primary ? "bg-fg text-bg" : "bg-white hover:bg-mist"}`}
    >
      {label}
    </button>
  );
}
