import Link from "next/link";
import { media } from "@/lib/design-tokens";
import { hero, route, stats } from "@/lib/landing/copy";
import { activityCount, operators, safetyTopicCount, slotDays, totalSlots } from "@/lib/landing/data";
import { BackgroundVideo } from "./BackgroundVideo";
import { DemoRequest } from "./DemoRequest";
import { PositionTicker } from "./PositionTicker";
import { T } from "./Text";

const statValues: Record<(typeof stats)[number]["key"], string> = {
  operators: String(operators.length),
  activities: String(activityCount),
  slots: new Intl.NumberFormat("en-IN").format(totalSlots),
  safety: String(safetyTopicCount),
};

const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

export function Hero() {
  return (
    <section id="top" aria-labelledby="hero-title" className="relative isolate flex min-h-dvh flex-col text-bg">
      {/* Media: Draftly preset video until the team has India footage. Poster doubles as the still for reduced motion. */}
      <div className="absolute inset-0 -z-10 overflow-hidden bg-fg">
        <BackgroundVideo
          src={media.heroVideo}
          poster={media.ctaDusk}
          eager
          className="size-full scale-105 object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(15_42_51/0.55)_0%,rgb(15_42_51/0.25)_40%,rgb(15_42_51/0.85)_100%)]" />
      </div>

      <div className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col justify-end px-5 pb-10 pt-[calc(var(--header-h)+4rem)] md:px-10 md:pb-14">
        <p className="label reveal flex flex-wrap items-center gap-x-3 gap-y-1 text-bg/85">
          <T c={hero.eyebrow} />
          <span aria-hidden="true" className="h-px w-8 bg-red" />
          <span className="text-bg/60">
            <T c={hero.eyebrowNote} />
          </span>
        </p>

        <h1
          id="hero-title"
          className="reveal mt-5 max-w-4xl font-display text-(length:--text-hero) font-light leading-[0.98] tracking-[-0.02em]"
          style={{ ["--delay" as string]: "80ms" }}
        >
          <T c={hero.titleLine1} />
          <br />
          <em className="italic">
            <T c={hero.titleLine2} />
          </em>
        </h1>

        <p
          className="reveal mt-6 max-w-xl text-base leading-relaxed text-bg/85 md:text-lg"
          style={{ ["--delay" as string]: "140ms" }}
        >
          <T c={hero.intro} />
        </p>

        <div className="mt-8">
          <DemoRequest
            operators={operators.map(({ id, name, location }) => ({ id, name, location }))}
            days={slotDays.map((d) => ({ value: d, label: dayLabel(d) }))}
          />
        </div>

        <div className="reveal mt-6 flex flex-wrap gap-x-8 gap-y-3" style={{ ["--delay" as string]: "260ms" }}>
          <Link
            href={hero.primaryCta.href}
            className="group inline-flex min-h-11 items-center gap-2 border-b border-bg/50 text-sm transition-colors hover:border-bg"
          >
            {hero.primaryCta.label}
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
              →
            </span>
          </Link>
          <a
            href={hero.secondaryCta.href}
            className="group inline-flex min-h-11 items-center gap-2 border-b border-bg/50 text-sm transition-colors hover:border-bg"
          >
            {hero.secondaryCta.label}
            <span aria-hidden="true" className="transition-transform group-hover:translate-y-0.5">
              ↓
            </span>
          </a>
        </div>
      </div>

      {/* Field notes bar */}
      <div className="border-t border-bg/15 bg-fg/40 backdrop-blur-sm">
        <div className="mx-auto grid max-w-[90rem] grid-cols-2 gap-y-6 px-5 py-6 md:grid-cols-5 md:px-10">
          <div className="col-span-2 md:col-span-1">
            <PositionTicker stops={route.stops.map(({ place, coords }) => ({ place, coords }))} />
          </div>
          <ul className="col-span-2 grid grid-cols-2 gap-y-6 md:col-span-4 md:grid-cols-4" aria-label="From the demo data">
            {stats.map((s) => (
              <li key={s.key} className="border-bg/15 md:border-l md:pl-6">
                <p className="font-display text-3xl">{statValues[s.key]}</p>
                <p className="label mt-1 text-bg/60">{s.label}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
