"use client";

import { useEffect, useState } from "react";

/** The reference's "Current position" readout, cycling through the demo operators. Static with reduced motion. */
export function PositionTicker({ stops }: { stops: { place: string; coords: string }[] }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => {
      if (!document.hidden) setI((n) => (n + 1) % stops.length);
    }, 3200);
    return () => window.clearInterval(t);
  }, [stops.length]);

  const s = stops[i];
  return (
    <div>
      <p className="label text-bg/60">Position</p>
      <p className="label mt-2 flex items-center gap-2 text-bg">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-red" />
        <span className="tabular-nums">{s.coords}</span>
      </p>
      <p className="label mt-1 text-bg/60">{s.place}</p>
    </div>
  );
}
