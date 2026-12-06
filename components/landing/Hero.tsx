import Link from "next/link";
import { media } from "@/lib/design-tokens";
import { hero, stats } from "@/lib/landing/copy";
import { activityCount, operators, safetyTopicCount, slotDays, totalSlots } from "@/lib/landing/data";
import { DemoRequest } from "./DemoRequest";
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

const BOOKING_BARS = [32, 48, 28, 66, 52, 74, 58, 82, 64, 70, 50, 62];

export function Hero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden bg-white pt-[calc(var(--header-h)+2.5rem)] pb-16 text-fg md:pt-[calc(var(--header-h)+4rem)] md:pb-24"
    >
      <div className="mx-auto max-w-[90rem] px-5 md:px-10">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          {/* Left column: natural, clear typography */}
          <div>
            <p className="label reveal text-red">
              <T c={hero.eyebrow} />
            </p>

            <h1
              id="hero-title"
              className="reveal mt-4 max-w-2xl font-display text-(length:--text-hero) font-extrabold leading-[1.06] tracking-[-0.025em] text-fg"
              style={{ ["--delay" as string]: "60ms" }}
            >
              <T c={hero.titleLine1} />{" "}
              <span className="text-red">
                <T c={hero.titleLine2} />
              </span>
            </h1>

            <p
              className="reveal mt-5 max-w-xl text-base leading-relaxed text-slate md:text-lg"
              style={{ ["--delay" as string]: "120ms" }}
            >
              <T c={hero.intro} />
            </p>

            <div className="reveal mt-8 flex flex-wrap items-center gap-3.5" style={{ ["--delay" as string]: "180ms" }}>
              <Link
                href={hero.primaryCta.href}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-red px-6 text-sm font-semibold text-white transition-all hover:brightness-105"
              >
                {hero.primaryCta.label}
                <span aria-hidden="true">→</span>
              </Link>
              <a
                href={hero.secondaryCta.href}
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-white px-6 text-sm font-semibold text-fg transition-colors hover:bg-mist"
              >
                {hero.secondaryCta.label}
              </a>
            </div>

            <ul className="reveal mt-10 grid grid-cols-2 gap-6 border-t border-border pt-7 sm:grid-cols-4" style={{ ["--delay" as string]: "220ms" }} aria-label="From the demo data">
              {stats.map((s) => (
                <li key={s.key}>
                  <p className="font-display text-2xl font-extrabold text-fg sm:text-3xl">{statValues[s.key]}</p>
                  <p className="mt-0.5 text-xs font-medium text-slate">{s.label}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* Right column: clean human-crafted visual collage with real adventure photos & simple chart */}
          <div className="reveal grid gap-4 sm:grid-cols-2" style={{ ["--delay" as string]: "140ms" }}>
            <figure className="overflow-hidden rounded-2xl border border-border bg-bg-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={media.tourKayak}
                alt="River rafting on mountain rapids"
                className="aspect-[4/5] w-full object-cover"
              />
              <figcaption className="flex items-center justify-between px-4 py-3 text-xs">
                <span className="font-semibold text-fg">Rishikesh · Water</span>
                <span className="font-mono text-red">Rs 800</span>
              </figcaption>
            </figure>

            <div className="grid gap-4">
              <figure className="overflow-hidden rounded-2xl border border-border bg-bg-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={media.tourRidge}
                  alt="Mountain ridge adventure"
                  className="aspect-[4/3] w-full object-cover"
                />
                <figcaption className="flex items-center justify-between px-4 py-2.5 text-xs">
                  <span className="font-semibold text-fg">Bir-Billing &amp; Heights</span>
                  <span className="font-mono text-red">Rs 3,000+</span>
                </figcaption>
              </figure>

              <div className="rounded-2xl border border-border bg-white p-4">
                <div className="flex items-baseline justify-between">
                  <p className="text-xs font-semibold text-fg">Weekly Slot Demand</p>
                  <span className="font-mono text-[11px] text-slate">{new Intl.NumberFormat("en-IN").format(totalSlots)} seats</span>
                </div>
                <div className="mt-3 flex h-16 items-end gap-1.5" aria-hidden="true">
                  {BOOKING_BARS.map((h, idx) => (
                    <div
                      key={idx}
                      className={`animate-bar flex-1 rounded-t-sm ${idx === 2 ? "bg-border" : "bg-red/85"}`}
                      style={{ height: `${h}%`, animationDelay: `${idx * 40}ms` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Try it as a customer quick launcher */}
        <div className="mt-14">
          <DemoRequest
            operators={operators.map(({ id, name, location }) => ({ id, name, location }))}
            days={slotDays.map((d) => ({ value: d, label: dayLabel(d) }))}
          />
        </div>
      </div>
    </section>
  );
}
