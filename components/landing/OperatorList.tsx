"use client";

import { useState } from "react";

type Row = { id: string; name: string; owner: string; location: string; activities: number; languages: string };

/** The reference's guides list: hover, focus or tap a name to bring it forward next to the photo. */
export function OperatorList({
  rows,
  image,
  imageAlt,
  activitiesLabel,
  speaksLabel,
}: {
  rows: Row[];
  image: string;
  imageAlt: string;
  activitiesLabel: string;
  speaksLabel: string;
}) {
  const [active, setActive] = useState(0);
  const a = rows[active];

  return (
    <div className="mt-12 grid gap-10 md:grid-cols-[1fr_1.1fr] md:gap-16">
      <figure className="reveal relative aspect-[4/5] overflow-hidden bg-teal">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt={imageAlt}
          width={1200}
          height={1500}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-fg/90 to-transparent p-5 text-bg">
          <p className="font-display text-2xl" aria-live="polite">
            {a.owner}
          </p>
          <p className="label mt-1 text-bg/70">
            {a.name} · {a.location}
          </p>
        </figcaption>
      </figure>

      <ol className="border-t border-fg/15">
        {rows.map((r, i) => (
          <li key={r.id} className="border-b border-fg/15">
            <button
              type="button"
              aria-pressed={i === active}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
              className="group grid w-full grid-cols-[2rem_1fr] items-baseline gap-x-4 py-6 text-left"
            >
              <span className={`label ${i === active ? "text-red" : "text-slate"}`}>0{i + 1}</span>
              <span>
                <span
                  className={`block font-display text-(length:--text-h3) leading-tight transition-transform duration-200 ${
                    i === active ? "translate-x-1" : "opacity-60 group-hover:opacity-100"
                  }`}
                >
                  {r.owner}
                </span>
                <span className="mt-1 block text-sm text-slate">{r.name}</span>
                <span className="label mt-3 flex flex-wrap gap-x-4 gap-y-1 text-slate">
                  <span>{r.location}</span>
                  <span>
                    {r.activities} {activitiesLabel}
                  </span>
                  <span>
                    {speaksLabel} {r.languages}
                  </span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
