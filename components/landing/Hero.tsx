import Link from "next/link";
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

const BOOKING_BARS = [28, 46, 22, 62, 48, 68, 52, 74, 58, 64, 44, 56];

const LIVE_ROWS = [
  { name: "River Rafting Rishikesh", badge: "Active", cls: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  { name: "Bungee Jumping", badge: "New", cls: "bg-rose-soft text-red border-rose-border", dot: "bg-red" },
  { name: "Paragliding Bir", badge: "Pending", cls: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500" },
];

export function Hero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden bg-[radial-gradient(ellipse_at_top_right,#FFEAE6_0%,#FFF8F6_38%,#FFFFFF_72%)] pt-[calc(var(--header-h)+2.5rem)] pb-16 text-fg md:pt-[calc(var(--header-h)+4rem)] md:pb-24"
    >
      <div className="mx-auto max-w-[90rem] px-5 md:px-10">
        <div className="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
          {/* Left column: clear headline, concise intro, coral CTA */}
          <div>
            <p className="label reveal inline-flex items-center gap-2 rounded-full border border-rose-border bg-rose-soft px-3.5 py-1 text-red">
              <span className="size-1.5 rounded-full bg-red" aria-hidden="true" />
              <T c={hero.eyebrow} />
            </p>

            <h1
              id="hero-title"
              className="reveal mt-5 max-w-2xl font-display text-(length:--text-hero) font-extrabold leading-[1.06] tracking-[-0.025em] text-fg"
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
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-red px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(232,83,66,0.55)] transition-all hover:-translate-y-0.5 hover:brightness-105"
              >
                {hero.primaryCta.label}
                <span aria-hidden="true">→</span>
              </Link>
              <a
                href={hero.secondaryCta.href}
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-white px-6 text-sm font-semibold text-fg shadow-xs transition-colors hover:bg-mist"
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

          {/* Right column: Vendor / Operator Dashboard Visual Card (matching okghumo.in) */}
          <div className="reveal relative mx-auto w-full max-w-lg lg:mx-0 lg:ml-auto" style={{ ["--delay" as string]: "160ms" }}>
            <div className="rounded-3xl border border-rose-border bg-white p-5 shadow-[0_24px_60px_-20px_rgba(232,83,66,0.22)] sm:p-6">
              {/* Card window bar */}
              <div className="flex items-center justify-between border-b border-border pb-3.5">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="size-2.5 rounded-full bg-[#FF5F56]" />
                  <span className="size-2.5 rounded-full bg-[#FFBD2E]" />
                  <span className="size-2.5 rounded-full bg-[#27C93F]" />
                </div>
                <span className="text-xs font-semibold text-slate">Operator &amp; Agency Desk</span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-border bg-rose-soft px-2.5 py-0.5 text-[11px] font-semibold text-red">
                  <span className="size-1.5 animate-pulse rounded-full bg-red" aria-hidden="true" />
                  Live
                </span>
              </div>

              {/* 3 KPI cards */}
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border border-rose-border/70 bg-bg-soft p-3 text-center">
                  <p className="text-base" aria-hidden="true">🎯</p>
                  <p className="mt-1 font-display text-xl font-extrabold text-fg">15K</p>
                  <p className="text-[11px] font-medium text-slate">Bookings</p>
                </div>
                <div className="rounded-2xl border border-rose-border/70 bg-bg-soft p-3 text-center">
                  <p className="text-base" aria-hidden="true">💰</p>
                  <p className="mt-1 font-display text-xl font-extrabold text-fg">5Cr+</p>
                  <p className="text-[11px] font-medium text-slate">Value</p>
                </div>
                <div className="rounded-2xl border border-rose-border/70 bg-bg-soft p-3 text-center">
                  <p className="text-base" aria-hidden="true">⛺</p>
                  <p className="mt-1 font-display text-xl font-extrabold text-fg">{operators.length}</p>
                  <p className="text-[11px] font-medium text-slate">Operators</p>
                </div>
              </div>

              {/* Monthly Bookings Mini Bar Chart */}
              <div className="mt-4 rounded-2xl border border-border bg-mist/40 p-4">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate">Monthly Bookings</p>
                  <span className="text-[11px] font-semibold text-emerald-600">+18% this week</span>
                </div>
                <div className="mt-3 flex h-20 items-end gap-1.5" aria-hidden="true">
                  {BOOKING_BARS.map((h, idx) => (
                    <div
                      key={idx}
                      className={`animate-bar flex-1 rounded-t-md transition-colors ${idx === 2 ? "bg-border" : "bg-red/85 hover:bg-red"}`}
                      style={{ height: `${h}%`, animationDelay: `${idx * 45}ms` }}
                    />
                  ))}
                </div>
              </div>

              {/* Activity Status Rows */}
              <ul className="mt-4 grid gap-2">
                {LIVE_ROWS.map((row) => (
                  <li key={row.name} className="flex items-center justify-between rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm">
                    <span className="flex items-center gap-2 font-medium text-fg">
                      <span className={`size-2 rounded-full ${row.dot}`} aria-hidden="true" />
                      {row.name}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${row.cls}`}>
                      {row.badge}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Floating Live Notification */}
            <div className="animate-float mt-4 inline-flex items-center gap-2.5 rounded-2xl border border-rose-border bg-white px-4 py-2.5 shadow-lg sm:absolute sm:-bottom-5 sm:-left-6 sm:mt-0">
              <span className="grid size-8 place-items-center rounded-xl bg-amber-50 text-base" aria-hidden="true">⚡</span>
              <div>
                <p className="text-xs font-bold text-fg">New Booking</p>
                <p className="text-[11px] text-slate">Bungee Jumping just now</p>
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
