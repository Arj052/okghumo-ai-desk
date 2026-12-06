"use client";

import { useEffect, useState } from "react";

/** Original lines about OkGhumo, rotated every few seconds (paused for reduced motion). */
const QUOTES = [
  ["The bot asks. A human says yes.", "OkGhumo field rule"],
  ["Real prices, real slots. No “DM for rates”.", "How we quote"],
  ["Say it once, in Hindi, English or Hinglish. We'll handle the fine print.", "Voice desk"],
  ["Bungee for two this Saturday? That's the whole message.", "Typical request"],
  ["Every seat is requested, never promised, until the operator approves.", "Booking promise"],
] as const;

export function QuoteRotator() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % QUOTES.length), 5000);
    return () => clearInterval(t);
  }, []);
  const [q, by] = QUOTES[i];
  return (
    <figure aria-live="polite" className="min-h-40">
      <blockquote key={i} className="okg-swap font-[family-name:var(--f-display)] text-[clamp(1.6rem,1rem+2vw,2.75rem)] font-bold leading-[1.05] tracking-[-0.02em]">
        “{q}”
      </blockquote>
      <figcaption key={`c${i}`} className="okg-swap mt-4 font-[family-name:var(--f-mono)] text-xs uppercase tracking-[0.18em] text-[var(--paper)]/75">— {by}</figcaption>
      <div className="mt-6 flex gap-2" aria-hidden>
        {QUOTES.map((_, n) => (
          <span key={n} className={`h-1 rounded-full transition-all duration-500 ${n === i ? "w-8 bg-[var(--ochre)]" : "w-3 bg-[var(--paper)]/40"}`} />
        ))}
      </div>
    </figure>
  );
}
