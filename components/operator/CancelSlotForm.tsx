"use client";

import { useActionState, useState } from "react";
import { cancelSlot, type ActionState } from "@/lib/dashboard/actions";
import type { DashSlot } from "@/lib/dashboard/data";
import { opLabels, type OpLang } from "@/lib/dashboard/labels";

export function CancelSlotForm({ slots, lang }: { slots: DashSlot[]; lang: OpLang }) {
  const labels = opLabels[lang];
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(cancelSlot, null);
  const choices = slots.filter((s) => s.status !== "cancelled" || s.guests_to_move > 0);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-full border border-rose-border bg-rose-soft px-4 text-sm font-semibold text-red transition-colors hover:bg-red hover:text-white">
        ⛈ {labels.cancelSlot}
      </button>
    );
  }
  return (
    <form action={action} className="grid gap-3 rounded-2xl border border-rose-border bg-white p-5 shadow-sm">
      <label className="grid gap-1 text-sm font-semibold text-fg">
        {labels.cancelPick}
        <select name="slot_id" required className="min-h-11 rounded-xl border border-border bg-white px-3 text-base font-normal outline-none focus:border-red">
          {choices.map((s) => (
            <option key={s.id} value={s.id}>
              {s.time} · {s.activity_name} {s.status === "cancelled" ? `(${labels.cancelled}: ${labels.guestsToMove(s.guests_to_move)})` : `(${s.capacity - s.seats_left}/${s.capacity})`}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold text-fg">
        {labels.cancelReason}
        <input name="reason" defaultValue={labels.cancelReasonDefault} required maxLength={200} className="min-h-11 rounded-xl border border-border bg-white px-3 text-base font-normal outline-none focus:border-red" />
      </label>
      <div className="flex flex-wrap gap-2.5">
        <button type="submit" disabled={pending} className="min-h-11 rounded-full bg-red px-5 text-sm font-semibold text-white shadow-xs transition-all hover:brightness-105 disabled:opacity-50">
          {labels.cancelConfirm}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-full border border-border bg-white px-5 text-sm font-medium text-fg hover:bg-mist">
          {labels.close}
        </button>
      </div>
      {state && <p role="status" className={`text-sm font-semibold ${state.ok ? "text-ok" : "text-red"}`}>{state.ok ? "✓" : labels.error}</p>}
    </form>
  );
}
