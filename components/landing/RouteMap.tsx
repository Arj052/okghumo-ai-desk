"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { T } from "./Text";
import type { Copy } from "@/lib/landing/copy";

type Stop = {
  operatorId: string;
  operatorName: string;
  place: string;
  coords: string;
  quote: string;
  outcome: Copy;
};

/*
 * Route drawn in a 1000 x 1000 box. Each cubic segment ends exactly on the next stop,
 * so stop i sits at roughly i / (stops - 1) of the path length.
 */
const PATH = "M420 120 C480 180 560 220 560 300 C560 400 400 430 380 520 C350 650 520 760 470 900";
const POINTS = [
  [420, 120],
  [560, 300],
  [380, 520],
  [470, 900],
];

export function RouteMap({
  stops,
  mapImage,
  mediaNote,
  children,
}: {
  stops: Stop[];
  mapImage: string;
  mediaNote: string;
  children: React.ReactNode;
}) {
  const section = useRef<HTMLDivElement>(null);
  const [scrollProgress, setProgress] = useState(1);
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAnimated(!reduced.matches);
    update();
    reduced.addEventListener("change", update);
    return () => reduced.removeEventListener("change", update);
  }, []);

  // Scroll-linked: progress follows scroll position, so it scrubs both ways.
  useEffect(() => {
    if (!animated) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const travel = r.height - window.innerHeight;
      const p = travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 1;
      setProgress(p);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [animated]);

  const progress = animated ? scrollProgress : 1;
  const last = stops.length - 1;
  const active = animated ? Math.min(last, Math.round(progress * last)) : -1;

  return (
    <div ref={section} className={animated ? "relative h-[360svh]" : "relative"}>
      <div
        className={`${
          animated ? "sticky top-0 h-svh" : "relative min-h-svh"
        } isolate overflow-hidden bg-fg text-bg`}
      >
        {/* Map backdrop. Draftly preset image (Norway coast) until the team supplies an India map. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={mapImage}
          alt=""
          width={1600}
          height={1600}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 -z-20 size-full object-cover opacity-45 mix-blend-luminosity"
        />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(31_78_90/0.35),rgb(15_42_51/0.92)_75%)]" />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 [background-image:linear-gradient(var(--bg)_1px,transparent_1px),linear-gradient(90deg,var(--bg)_1px,transparent_1px)] [background-size:96px_96px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)]"
          style={{ opacity: 0.06 }}
        />

        <svg
          viewBox="0 0 1000 1000"
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-x-0 top-[42%] -z-10 h-[30%] w-full md:inset-y-0 md:left-[18%] md:top-0 md:h-full md:w-[82%]"
          aria-hidden="true"
        >
          <path d={PATH} fill="none" stroke="var(--bg)" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="2 9" />
          <path
            d={PATH}
            fill="none"
            stroke="var(--red)"
            strokeWidth="4"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - progress}
          />
          {POINTS.map(([x, y], i) => {
            const reached = !animated || progress * last >= i - 0.02;
            return (
              <g key={i} style={{ opacity: reached ? 1 : 0.35, transition: "opacity 300ms ease-out" }}>
                <circle cx={x} cy={y} r={i === active ? 14 : 9} fill="var(--bg)" style={{ transition: "r 250ms ease-out" }} />
                <circle cx={x} cy={y} r={i === active ? 7 : 4.5} fill="var(--red)" style={{ transition: "r 250ms ease-out" }} />
                <text x={x + 24} y={y + 5} fill="var(--bg)" fontSize="20" fontFamily="var(--font-mono)" letterSpacing="2">
                  {stops[i]?.place.toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="mx-auto flex h-full max-w-[90rem] flex-col justify-between gap-10 px-5 pb-8 pt-[calc(var(--header-h)+3rem)] md:px-10 md:pb-12">
          <div className="max-w-md">{children}</div>

          <ol
            className={animated ? "relative min-h-64 max-w-md" : "grid gap-4 md:grid-cols-2 xl:grid-cols-4"}
            aria-label="Stops on the route"
          >
            {stops.map((s, i) => {
              const visible = !animated || i === active;
              return (
                <li
                  key={s.operatorId}
                  className={`border border-bg/15 bg-fg/80 p-5 backdrop-blur-md transition-[opacity,transform] duration-500 ease-out ${
                    animated ? "absolute inset-x-0 bottom-0" : ""
                  } ${visible ? "opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}
                  aria-hidden={animated && !visible ? true : undefined}
                >
                  <p className="label flex items-center justify-between text-bg/60">
                    <span>
                      <span className="text-red">0{i + 1}</span> / 0{stops.length}
                    </span>
                    <span>{s.coords}</span>
                  </p>
                  <h3 className="mt-3 font-display text-2xl">{s.operatorName}</h3>
                  <p className="label mt-1 text-bg/60">{s.place}</p>
                  <blockquote className="mt-4 border-l-2 border-red pl-3 font-display text-lg italic text-bg/90">
                    “{s.quote}”
                  </blockquote>
                  <p className="mt-3 text-sm leading-relaxed text-bg/80">
                    <T c={s.outcome} />
                  </p>
                  <Link
                    href={`/chat?operator=${s.operatorId}`}
                    tabIndex={animated && !visible ? -1 : undefined}
                    className="group mt-4 inline-flex min-h-11 items-center gap-2 border-b border-bg/40 text-sm hover:border-bg"
                  >
                    Ask this operator
                    <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
                      →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>

        <p className="label absolute bottom-3 right-10 hidden text-bg/40 md:block">{mediaNote}</p>
      </div>
    </div>
  );
}
