"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Muted looping background video. Plays only while on screen, never with reduced motion
 * (the poster stays as a still), and starts loading only near the viewport unless eager.
 */
export function BackgroundVideo({
  src,
  poster,
  eager = false,
  className = "",
}: {
  src: string;
  poster: string;
  eager?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [load, setLoad] = useState(eager);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setLoad(true);
        if (e.isIntersecting && !reduced.matches && !document.hidden) {
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(v);
    const onVisibility = () => (document.hidden ? v.pause() : undefined);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  return (
    <video
      ref={ref}
      className={className}
      poster={poster}
      muted
      loop
      playsInline
      preload={load ? "metadata" : "none"}
      aria-hidden="true"
      tabIndex={-1}
      src={load ? src : undefined}
    />
  );
}
