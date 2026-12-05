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
      <button type="button" onClick={() => setOpen(true)} className="min-h-14 rounded-lg border-2 border-[#dc3c3d] bg-white px-5 text-lg font-semibold text-[#8a1c1c] hover:bg-[#fde8e8]">
        ⛈ {labels.cancelSlot}
      </button>
    );
  }
  return (
    <form action={action} className="grid gap-3 rounded-xl border-2 border-[#dc3c3d] bg-white p-5">
      <label className="grid gap-1 text-lg font-semibold">
        {labels.cancelPick}
        <select name="slot_id" required className="min-h-12 rounded-md border-2 border-fg px-3 text-lg font-normal">
          {choices.map((s) => (
            <option key={s.id} value={s.id}>
              {s.time} · {s.activity_name} {s.status === "cancelled" ? `(${labels.cancelled}: ${labels.guestsToMove(s.guests_to_move)})` : `(${s.capacity - s.seats_left}/${s.capacity})`}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-lg font-semibold">
        {labels.cancelReason}
        <input name="reason" defaultValue={labels.cancelReasonDefault} required maxLength={200} className="min-h-12 rounded-md border-2 border-fg px-3 text-lg font-normal" />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className="min-h-14 rounded-lg border-2 border-[#8a1c1c] bg-[#dc3c3d] px-5 text-lg font-semibold text-white disabled:opacity-50">
          {labels.cancelConfirm}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-14 rounded-lg border-2 border-fg bg-white px-5 text-lg">
          {labels.close}
        </button>
      </div>
      {state && <p role="status" className={`text-lg font-semibold ${state.ok ? "text-[#0b5c18]" : "text-[#8a1c1c]"}`}>{state.ok ? "✓" : labels.error}</p>}
    </form>
  );
}
