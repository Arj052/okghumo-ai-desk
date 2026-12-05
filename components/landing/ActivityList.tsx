"use client";

import { useId, useState } from "react";
import type { ActivitySummary } from "@/lib/landing/data";

type Labels = { seeAll: string; hideAll: string; filterAll: string; verified: string; unverified: string };

/** The reference's "See all tours" listing: every activity in the data, filterable by operator. */
export function ActivityList({
  activities,
  operators,
  labels,
}: {
  activities: ActivitySummary[];
  operators: { id: string; name: string }[];
  labels: Labels;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("all");
  const id = useId();
  const shown = filter === "all" ? activities : activities.filter((a) => a.operatorId === filter);

  return (
    <div className="mt-12">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => setOpen((o) => !o)}
        className="group inline-flex min-h-11 items-center gap-2 border-b border-fg/40 text-sm hover:border-fg"
      >
        {open ? labels.hideAll : `${labels.seeAll} (${activities.length})`}
        <span aria-hidden="true" className={`transition-transform duration-200 ${open ? "-rotate-90" : "group-hover:translate-x-1"}`}>
          →
        </span>
      </button>

      <div id={`${id}-list`} hidden={!open} className="mt-8">
        <div role="group" aria-label="Filter by operator" className="flex flex-wrap gap-2">
          {[{ id: "all", name: labels.filterAll }, ...operators].map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={filter === o.id}
              onClick={() => setFilter(o.id)}
              className={`min-h-11 border px-4 text-sm transition-colors ${
                filter === o.id ? "border-fg bg-fg text-bg" : "border-fg/20 hover:border-fg/60"
              }`}
            >
              {o.name}
            </button>
          ))}
        </div>

        <p className="sr-only" aria-live="polite">
          {shown.length} activities shown
        </p>

        <ul className="mt-6 border-t border-fg/15">
          {shown.map((a) => (
            <li
              key={a.id}
              className="grid grid-cols-1 gap-1 border-b border-fg/15 py-4 sm:grid-cols-[1.4fr_1fr_1fr] sm:items-baseline sm:gap-6"
            >
              <div>
                <p className="font-display text-xl">{a.name}</p>
                <p className="label mt-1 text-slate">
                  {a.operatorName} · {a.location}
                </p>
              </div>
              <p className="text-sm">
                {a.priceLabel} <span className="text-slate">· {a.durationLabel}</span>
              </p>
              <p className="label flex items-center gap-2 text-slate">
                <span aria-hidden="true" className={`size-1.5 rounded-full ${a.verified ? "bg-moss" : "bg-red"}`} />
                {a.verified ? labels.verified : labels.unverified}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
