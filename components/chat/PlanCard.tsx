"use client";

import { useState } from "react";
import type { ChatPlanCard } from "@/lib/chat/plans";

const rs = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function PlanCard({
  card,
  onSelectActivity,
  onPaid,
}: {
  card: ChatPlanCard;
  onSelectActivity?: (prompt: string, operatorId: string) => void;
  onPaid?: (summary: string) => void;
}) {
  const [selectedPlanId, setSelectedPlanId] = useState(card.plans[0]?.id ?? "standard");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [guests, setGuests] = useState(2);
  const [slotTime, setSlotTime] = useState(card.slots.find((s) => s.status === "open")?.time ?? card.slots[0]?.time ?? "09:00");
  const [payMethod, setPayMethod] = useState<"upi" | "card" | "desk">("upi");
  const [receipt, setReceipt] = useState<string | null>(null);

  const plan = card.plans.find((p) => p.id === selectedPlanId) ?? card.plans[0];
  const total = (plan?.priceInr ?? card.priceInr) * guests;

  function confirmDemoPay(e: React.FormEvent) {
    e.preventDefault();
    const ref = `OKG-${Math.floor(1000 + Math.random() * 9000)}`;
    setReceipt(ref);
    setCheckoutOpen(false);
    onPaid?.(`Payment demo confirmed (${ref}): ${card.name} · ${plan?.name} for ${guests} guest(s) at ${slotTime} (${rs(total)} via ${payMethod.toUpperCase()}).`);
  }

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-rose-border bg-white shadow-sm animate-pop-in">
      {/* Header with Image & Badges */}
      <div className="relative h-36 w-full overflow-hidden bg-mist">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={card.image} alt={card.name} className="size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-fg/75 via-fg/20 to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-fg shadow-xs">
            {card.location} · {card.durationMin}m
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-xs ${
              card.rulesStatus === "published" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
            }`}
          >
            {card.rulesStatus === "published" ? "✓ Verified Rules" : "⏳ Operator Confirms"}
          </span>
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
          <h3 className="font-display text-lg font-bold leading-tight">{card.name}</h3>
          <span className="rounded-full bg-red px-2.5 py-0.5 font-mono text-xs font-bold">
            {card.priceInr > 0 ? `${rs(card.priceInr)}/p` : "Free"}
          </span>
        </div>
      </div>

      <div className="grid gap-3 p-3.5 text-sm">
        {/* Plans / Packages */}
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate">Available Plans</p>
          <div className="mt-1.5 grid gap-1.5 sm:grid-cols-3">
            {card.plans.map((p) => {
              const active = p.id === selectedPlanId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlanId(p.id);
                    setReceipt(null);
                  }}
                  className={`rounded-xl border p-2.5 text-left transition-all ${
                    active ? "border-red bg-rose-soft/60 ring-1 ring-red/20" : "border-border bg-white hover:bg-mist/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-fg">{p.name}</span>
                    {p.badge && <span className="rounded-full bg-red px-1.5 py-0.5 text-[9px] font-bold text-white">{p.badge}</span>}
                  </div>
                  <p className="mt-1 font-mono text-sm font-bold text-red">
                    {p.priceInr > 0 ? rs(p.priceInr) : "Free"}
                    <span className="ml-1 text-[10px] font-normal text-slate">{p.unitLabel}</span>
                  </p>
                  <ul className="mt-1 space-y-0.5 text-[11px] text-slate">
                    {p.perks.slice(0, 2).map((perk) => (
                      <li key={perk}>• {perk}</li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>
        </div>

        {/* Rules & Indications */}
        <div className="grid gap-2 rounded-xl border border-border bg-mist/50 p-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate">Rules &amp; Eligibility</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {card.rulesList.map((r) => (
                <span key={r} className="rounded-full border border-border bg-white px-2.5 py-0.5 text-xs font-medium text-fg">
                  {r}
                </span>
              ))}
            </div>
            {card.medicalExclusions.length > 0 && (
              <p className="mt-1.5 text-xs text-red">
                <strong>Not suitable if:</strong> {card.medicalExclusions.join(", ")}
              </p>
            )}
          </div>

          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate">Indications &amp; Policy</p>
            <ul className="mt-1 space-y-0.5 text-xs text-slate">
              {card.indications.map((ind) => (
                <li key={ind}>• {ind}</li>
              ))}
              <li>• {card.cancellationSummary}</li>
            </ul>
          </div>

          {card.slots.length > 0 && (
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate">Today&apos;s Slot Indications</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {card.slots.map((s) => (
                  <span
                    key={s.time}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      s.status === "cancelled"
                        ? "border-rose-border bg-rose-soft text-red line-through"
                        : s.seatsLeft <= 4
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {s.time} · {s.status === "cancelled" ? "Cancelled" : `${s.seatsLeft} left`}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Exciting Upgrade / Related Plan */}
        {card.excitingUpgrade && onSelectActivity && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-border bg-bg-soft px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-red">🔥 More Exciting</p>
              <p className="truncate text-xs font-semibold text-fg">{card.excitingUpgrade.tagline}</p>
            </div>
            <button
              type="button"
              onClick={() => onSelectActivity(`Tell me about ${card.excitingUpgrade!.name} — plans, rules, and slots`, card.operatorId)}
              className="shrink-0 rounded-full border border-rose-border bg-white px-3 py-1 text-xs font-semibold text-red transition-colors hover:bg-red hover:text-white"
            >
              Explore →
            </button>
          </div>
        )}

        {/* Receipt or In-Chat Payment CTA */}
        {receipt ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800 animate-pop-in">
            <p className="text-xs font-bold">✓ Demo Payment &amp; Request Confirmed · {receipt}</p>
            <p className="mt-0.5 text-xs">
              {card.name} ({plan?.name}) · {guests} guest(s) · {slotTime} · {rs(total)} ({payMethod.toUpperCase()})
            </p>
          </div>
        ) : card.bookable && card.priceInr > 0 ? (
          checkoutOpen ? (
            <form onSubmit={confirmDemoPay} className="grid gap-2.5 rounded-xl border border-rose-border bg-bg-soft p-3 animate-pop-in">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-fg">In-Chat Quick Checkout (Demo)</p>
                <button type="button" onClick={() => setCheckoutOpen(false)} className="text-xs text-slate hover:text-fg">
                  Close
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1 text-[11px] font-semibold text-slate">
                  Guests
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={guests}
                    onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                    className="min-h-9 rounded-lg border border-border bg-white px-2.5 text-sm font-semibold text-fg"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-semibold text-slate">
                  Time Slot
                  <select
                    value={slotTime}
                    onChange={(e) => setSlotTime(e.target.value)}
                    className="min-h-9 rounded-lg border border-border bg-white px-2 text-sm font-semibold text-fg"
                  >
                    {card.slots.filter((s) => s.status === "open").map((s) => (
                      <option key={s.time} value={s.time}>
                        {s.time} ({s.seatsLeft} seats)
                      </option>
                    ))}
                    {card.slots.filter((s) => s.status === "open").length === 0 && <option value="09:00">09:00 (Request)</option>}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "upi", label: "UPI / GPay" },
                    { id: "card", label: "Card" },
                    { id: "desk", label: "Pay at Desk" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPayMethod(m.id)}
                    className={`min-h-8 rounded-lg border text-xs font-semibold ${
                      payMethod === m.id ? "border-red bg-red text-white" : "border-border bg-white text-fg"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button type="submit" className="min-h-10 w-full rounded-full bg-red text-xs font-bold text-white shadow-xs transition-all hover:brightness-105">
                Pay {rs(total)} &amp; Confirm Request →
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="min-h-10 w-full rounded-full bg-red text-xs font-bold text-white shadow-xs transition-all hover:brightness-105"
            >
              Book &amp; Pay in Chat · {rs(total)} ({guests} guests)
            </button>
          )
        ) : null}
      </div>
    </div>
  );
}
