"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Background film for large screens only. Phones, data-saver and reduced-motion users get the
 * still poster, so low-end devices never decode video while scrolling. Pauses off-screen.
 */
export function HeroVideo({ src, poster, className = "" }: { src: string; poster: string; className?: string }) {
  const [play, setPlay] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const ok = window.matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)").matches && !conn?.saveData;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- device check must run in the browser
    setPlay(ok);
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()));
    io.observe(v);
    return () => io.disconnect();
  }, [play]);

  return play ? (
    <video ref={ref} className={className} src={src} poster={poster} autoPlay muted loop playsInline preload="metadata" aria-hidden />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- remote preset image, decorative
    <img className={className} src={poster} alt="" aria-hidden decoding="async" fetchPriority="high" />
  );
}
