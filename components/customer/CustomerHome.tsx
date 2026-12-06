"use client";

import { HeroVideo } from "@/components/ui/HeroVideo";
import { ACTIVITY_PHOTOS } from "@/lib/landing/photos";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Departure, DeskActivity, DeskRequest } from "@/lib/desk";
import { CustomerChat } from "./CustomerChat";

/**
 * Customer + travel agency home, laid out after the FARTHEST template (contour paper, hero film,
 * numbered sections, departures board) with OkGhumo's own data. Every "Reserve" goes through the
 * real assistant, which checks rules and slots and sends the request to the operator for approval.
 * Media: the template's hosted files (brief section 7), linked directly.
 */

type Operator = { id: string; name: string; location: string };
const M = "https://www.draftly.space/preset-sites/farthest/media";
const IMG = (n: string) => `${M}/img/${n}-1920.webp`;

const REGION_IMG: Record<string, string> = {
  op_ganga: IMG("k2-valley-compass"),
  op_himalaya: IMG("trip-karakoram"),
  op_coast: IMG("trip-patagonia"),
  op_thar: IMG("k3-camp-fire"),
};
const CATEGORY_IMG: Record<string, string> = {
  stay: IMG("k3-camp-fire"),
  heights: IMG("ridge-banner"),
  air: IMG("ridge-banner"),
  snow: IMG("trip-svalbard"),
  trek: IMG("k1-summit-rings"),
};
const imgFor = (a: DeskActivity) => ACTIVITY_PHOTOS[a.id]?.src ?? CATEGORY_IMG[a.category] ?? REGION_IMG[a.operatorId] ?? IMG("ridge-banner");
/** Lead photo for each region: its signature activity (real photo from that place). */
const REGION_LEAD: Record<string, string> = { op_ganga: "rafting_9km", op_himalaya: "paragliding_bir", op_coast: "scuba_andaman", op_thar: "camel_safari" };

/** Photo credit, required by the free licences (author, licence, link to the source page). */
function Credit({ id, className = "" }: { id: string; className?: string }) {
  const p = ACTIVITY_PHOTOS[id];
  if (!p) return null;
  return (
    <a href={p.page} target="_blank" rel="noopener noreferrer" className={`absolute bottom-2 right-2 z-10 max-w-[85%] truncate rounded bg-black/55 px-1.5 py-0.5 text-[10px] leading-tight text-white/90 hover:bg-black/75 ${className}`}>
      Photo: {p.author} · {p.license} · Wikimedia Commons
    </a>
  );
}

function Thumb({ id }: { id: string }) {
  const p = ACTIVITY_PHOTOS[id];
  // eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnail
  return p ? <img src={p.src} alt="" width={56} height={56} loading="lazy" decoding="async" className="size-14 shrink-0 rounded-[4px] object-cover" /> : null;
}
const rs = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const unitLabel = (u: string | null) => (u === "per_person" ? "per person" : u ? u.replace(/_/g, " ") : "");

/** Fades sections in once, ~15% into view (brief §6). Content is in the HTML either way. */
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("[data-reveal]");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -15% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

function Kicker({ n, children, light = false }: { n: string; children: React.ReactNode; light?: boolean }) {
  return (
    <p className={`font-[family-name:var(--f-mono)] text-xs uppercase tracking-[0.18em] ${light ? "text-[var(--paper)]/80" : "text-[var(--moss)]"}`}>
      <span className="text-[var(--red)]">{n}</span> / {children}
    </p>
  );
}

export function CustomerHome({
  name,
  operators,
  activities,
  requests,
  departures,
}: {
  name: string | null;
  operators: Operator[];
  activities: DeskActivity[];
  requests: DeskRequest[];
  departures: Departure[];
}) {
  useReveal();
  const askRef = useRef<((text: string, operatorId?: string) => void) | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [region, setRegion] = useState(operators[0]?.id ?? "");
  const [reserve, setReserve] = useState<{ activity: DeskActivity; departure?: Departure } | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const first = name?.split(" ")[0] ?? null;

  // All adventures in one slider, the most popular first; chips filter by region.
  const [slideRegion, setSlideRegion] = useState<string>("all");
  const featured = useMemo(() => {
    const top = ["rafting_9km", "bungee_rishikesh", "paragliding_bir", "scuba_andaman", "camel_safari", "skiing"];
    const rank = (a: DeskActivity) => (top.includes(a.id) ? top.indexOf(a.id) : 99);
    return [...activities].filter((a) => slideRegion === "all" || a.operatorId === slideRegion).sort((a, b) => rank(a) - rank(b));
  }, [activities, slideRegion]);
  const sliderRef = useRef<HTMLUListElement>(null);
  const slide = (dir: 1 | -1) => sliderRef.current?.scrollBy({ left: dir * sliderRef.current.clientWidth * 0.9, behavior: "smooth" });
  const regionActivities = activities.filter((a) => a.operatorId === region);
  const cheapest = activities.reduce((m, a) => (a.price != null && a.price > 0 && a.price < m ? a.price : m), Infinity);


  useEffect(() => {
    if (!chatOpen && !reserve) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setChatOpen(false);
      setReserve(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chatOpen, reserve]);

  function ask(text: string, operatorId?: string) {
    setChatOpen(true);
    // The panel mounts on first open; give it a frame to register its ask handler.
    requestAnimationFrame(() => requestAnimationFrame(() => askRef.current?.(text, operatorId)));
  }

  return (
    <div className="okg-farthest bg-[var(--paper)] text-[var(--ink)]">
      <a href="#adventures" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-20 focus:z-50 focus:rounded focus:bg-[var(--ink)] focus:px-4 focus:py-2 focus:text-[var(--paper)]">
        Skip to adventures
      </a>

      {/* Section nav */}
      <nav aria-label="Page sections" className="sticky top-0 z-30 border-b border-[var(--ink)]/10 bg-[var(--paper)] md:bg-[var(--paper)]/90 md:backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-5 py-3">
          <span className="font-[family-name:var(--f-display)] text-lg font-extrabold tracking-tight"><img src="/mascot.png" alt="" aria-hidden="true" width={56} height={56} className="-my-3 mr-2 inline-block size-14 align-middle object-contain" />OKGHUMO</span>
          <ul className="hidden gap-6 text-sm md:flex">
            {[["#adventures", "Adventures"], ["#how", "How it works"], ["#departures", "Departures"], ["#regions", "Regions"]].map(([h, l]) => (
              <li key={h}><a href={h} className="okg-link">{l}</a></li>
            ))}
          </ul>
          <button type="button" onClick={() => setMobileNav((v) => !v)} aria-expanded={mobileNav} aria-controls="okg-mnav" className="ml-auto min-h-11 rounded-full border border-[var(--ink)]/20 px-4 text-sm md:hidden">
            Menu
          </button>
          <div className="ml-auto hidden items-center gap-5 text-sm md:flex">
            <a href="/welcome?change=1" className="okg-link">Switch role</a>
            <form action="/auth/sign-out" method="post"><button className="okg-link">Sign out</button></form>
            <button type="button" onClick={() => setChatOpen(true)} className="okg-btn">Ask OkGhumo</button>
          </div>
        </div>
        {mobileNav && (
          <ul id="okg-mnav" className="grid gap-1 border-t border-[var(--ink)]/10 px-5 py-3 md:hidden">
            {[["#adventures", "Adventures"], ["#how", "How it works"], ["#departures", "Departures"], ["#regions", "Regions"]].map(([h, l]) => (
              <li key={h}><a href={h} onClick={() => setMobileNav(false)} className="block min-h-11 py-2">{l}</a></li>
            ))}
            <li className="mt-1 flex gap-5 border-t border-[var(--ink)]/10 pt-3 text-sm">
              <a href="/welcome?change=1" className="block min-h-11 py-2">Switch role</a>
              <form action="/auth/sign-out" method="post"><button className="block min-h-11 py-2">Sign out</button></form>
            </li>
          </ul>
        )}
      </nav>

      {/* 01 Hero */}
      <header className="relative isolate overflow-hidden">
        <HeroVideo className="absolute inset-0 -z-10 h-full w-full object-cover" src={`${M}/hero.mp4`} poster={IMG("mobile-hero")} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#1B1F23]/55 via-[#1B1F23]/25 to-[#1B1F23]/75" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#1B1F23]/70 via-[#1B1F23]/30 to-transparent" />
        <div className="mx-auto flex min-h-[calc(100dvh-8rem)] max-w-7xl flex-col justify-end px-5 pb-12 pt-24 text-[var(--paper)]">
          <p className="okg-hero-in font-[family-name:var(--f-mono)] text-xs tracking-[0.18em]">N 30°05′ · E 078°16′ — RISHIKESH AND BEYOND</p>
          <h1 className="okg-hero-in mt-4 max-w-4xl font-[family-name:var(--f-display)] text-[clamp(2.9rem,1.6rem+6vw,7.5rem)] font-extrabold leading-[0.92] tracking-[-0.03em]" style={{ animationDelay: "80ms" }}>
            {first ? `${first}, go` : "Go"} further than the <span className="text-[var(--ochre)]">group chat</span> dares.
          </h1>
          <p className="okg-hero-in mt-5 max-w-xl text-lg text-[var(--paper)] [text-shadow:0_1px_12px_rgba(0,0,0,.45)]" style={{ animationDelay: "160ms" }}>
            Rafting, bungee, paragliding and desert nights across four regions. Real prices, real age and weight rules, real free slots — and a person approves every booking.
          </p>
          <div className="okg-hero-in mt-8 flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
            <a href="#adventures" className="okg-btn okg-btn-red">Find an adventure</a>
            <button type="button" onClick={() => setChatOpen(true)} className="okg-btn okg-btn-ghost">Ask in text or voice</button>
          </div>
          <dl className="mt-12 grid max-w-3xl grid-cols-2 gap-x-8 gap-y-4 border-t border-[var(--paper)]/25 pt-5 text-sm sm:grid-cols-4">
            <div><dt className="text-[var(--paper)]/65">Activities</dt><dd className="font-[family-name:var(--f-display)] text-2xl font-bold">{activities.length}</dd></div>
            <div><dt className="text-[var(--paper)]/65">Regions</dt><dd className="font-[family-name:var(--f-display)] text-2xl font-bold">{operators.length}</dd></div>
            <div><dt className="text-[var(--paper)]/65">From</dt><dd className="font-[family-name:var(--f-display)] text-2xl font-bold">{Number.isFinite(cheapest) ? rs(cheapest) : "—"}</dd></div>
            <div><dt className="text-[var(--paper)]/65">Auto-confirmed</dt><dd className="font-[family-name:var(--f-display)] text-2xl font-bold">Never</dd></div>
          </dl>
        </div>
      </header>

      {/* 02 Adventures */}
      <section id="adventures" className="okg-contour scroll-mt-32 px-5 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl">
          <div data-reveal className="okg-reveal grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <Kicker n="02">Adventures</Kicker>
              <h2 className="mt-3 font-display-f text-[clamp(2.2rem,1.4rem+3.5vw,4.5rem)]">{activities.length} ways to get <em className="not-italic text-[var(--red)]">properly</em> far.</h2>
              <p className="mt-3 max-w-xl text-[var(--ink)]/70">{activities.length} activities across {operators.length} regions. Swipe or use the arrows — the popular ones come first.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => slide(-1)} aria-label="Previous adventures" className="grid size-12 place-items-center rounded-full border border-[var(--ink)]/20 bg-[var(--paper)] text-xl transition-colors hover:bg-[var(--ink)] hover:text-[var(--paper)]">←</button>
              <button type="button" onClick={() => slide(1)} aria-label="Next adventures" className="grid size-12 place-items-center rounded-full border border-[var(--ink)]/20 bg-[var(--paper)] text-xl transition-colors hover:bg-[var(--ink)] hover:text-[var(--paper)]">→</button>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Filter adventures by region">
            {[{ id: "all", label: `All ${activities.length}` }, ...operators.map((o) => ({ id: o.id, label: o.location.split(",")[0] }))].map((c) => (
              <button key={c.id} type="button" role="tab" aria-selected={slideRegion === c.id} onClick={() => { setSlideRegion(c.id); sliderRef.current?.scrollTo({ left: 0 }); }} className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition-colors ${slideRegion === c.id ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]" : "border-[var(--ink)]/20 hover:border-[var(--ink)]"}`}>
                {c.label}
              </button>
            ))}
          </div>
          <ul ref={sliderRef} className="okg-slider -mx-5 mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-5 pb-4">
            {featured.map((a, i) => (
              <li key={a.id} className="okg-slide-in w-[82%] shrink-0 snap-start sm:w-[46%] lg:w-[31.5%]" style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}>
                <article className="group flex h-full flex-col overflow-hidden rounded-[6px] border border-[var(--ink)]/12 bg-[var(--paper)] transition-transform duration-300 hover:-translate-y-1">
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <img src={imgFor(a)} alt={a.name} width={1280} height={960} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    <Credit id={a.id} />
                    <span className="absolute left-3 top-3 rounded-full bg-[var(--paper)] px-2.5 py-1 font-[family-name:var(--f-mono)] text-[11px] uppercase tracking-wider">{a.location.split(",")[0]}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-[family-name:var(--f-display)] text-2xl font-bold leading-tight">{a.name}</h3>
                    {a.rule && <p className="mt-1 font-[family-name:var(--f-mono)] text-xs text-[var(--moss)]">{a.rule}</p>}
                    <div className="mt-auto flex items-end justify-between gap-3 pt-6">
                      <p>
                        {a.price != null ? <span className="font-[family-name:var(--f-display)] text-2xl font-bold">{a.price === 0 ? "Free" : rs(a.price)}</span> : <span className="text-sm">Price on request</span>}
                        {a.price ? <span className="ml-1 text-sm text-[var(--ink)]/60">{unitLabel(a.unit)}</span> : null}
                      </p>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => ask(`Tell me about ${a.name} — price, rules and free slots?`, a.operatorId)} className="okg-btn okg-btn-quiet">Ask</button>
                        <button type="button" onClick={() => setReserve({ activity: a })} className="okg-btn okg-btn-red">Reserve</button>
                      </div>
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 03 Field rule */}
      <section className="relative overflow-hidden bg-[var(--moss)] px-5 py-20 text-[var(--paper)] sm:py-28">
        <img src={IMG("guides")} alt="" width={1920} height={1080} loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-luminosity" />
        <div className="relative mx-auto grid max-w-7xl gap-12 md:grid-cols-2 md:items-center">
          <div data-reveal className="okg-reveal">
            <Kicker n="03" light>Field rule 01</Kicker>
            <h2 className="mt-3 font-display-f text-[clamp(2.2rem,1.4rem+3.5vw,4.5rem)]">The bot asks. <br />A human says yes.</h2>
            <p className="mt-5 max-w-lg text-[var(--paper)]/85">
              OkGhumo checks the price list, age and weight limits and free seats in seconds. It never confirms anything. Every request lands with the operator, who approves it — and only then do you pay.
            </p>
          </div>
          <dl data-reveal className="okg-reveal grid grid-cols-2 gap-px overflow-hidden rounded-[6px] bg-[var(--paper)]/20">
            {[
              ["0", "bookings confirmed by the bot"],
              ["3", "languages: English, Hindi, Hinglish"],
              [String(operators.length), "operators approving requests"],
              ["30s", "longest voice note it will take"],
            ].map(([n, l]) => (
              <div key={l} className="bg-[var(--moss)] p-6">
                <dt className="sr-only">{l}</dt>
                <dd className="font-[family-name:var(--f-display)] text-5xl font-extrabold">{n}</dd>
                <p className="mt-2 text-sm text-[var(--paper)]/75">{l}</p>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 04 How it works */}
      <section id="how" className="okg-contour scroll-mt-32 px-5 py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[5fr_7fr]">
          <div data-reveal className="okg-reveal">
            <Kicker n="04">How it works</Kicker>
            <h2 className="mt-3 font-display-f text-[clamp(2.2rem,1.4rem+3.5vw,4.5rem)]">Four steps from <br />“kal kya karein?”</h2>
            <p className="mt-4 max-w-md text-[var(--ink)]/70">The plan is the profile: ask, check, request, approve. The red line draws itself as you read.</p>
            <button type="button" onClick={() => setChatOpen(true)} className="okg-btn okg-btn-red mt-6">Start with a question</button>
          </div>
          <ol className="relative grid gap-8 border-l-2 border-[var(--ink)]/10 pl-8">
            <span aria-hidden className="okg-draw absolute -left-[2px] top-0 h-full w-[2px] origin-top bg-[var(--red)]" />
            {[
              ["Ask", "Type or send a voice note — English, Hindi or Hinglish. “Bungee for 2 this Saturday?” is enough."],
              ["Check", "Code looks up the operator’s price list, age and weight rules and free slots. The AI only phrases the answer."],
              ["Request", "Happy with it? Reserve. Your seats are requested, not booked — nothing is promised yet."],
              ["Approve, then pay", "The operator approves (or calls you). You pay only after that, never before."],
            ].map(([t, d], i) => (
              <li key={t} data-reveal className="okg-reveal relative" style={{ transitionDelay: `${i * 60}ms` }}>
                <span className="absolute -left-[2.6rem] top-1 grid size-5 place-items-center rounded-full border-2 border-[var(--red)] bg-[var(--paper)] font-[family-name:var(--f-mono)] text-[10px]">{i + 1}</span>
                <p className="font-[family-name:var(--f-mono)] text-xs uppercase tracking-wider text-[var(--moss)]">Step {String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-1 font-[family-name:var(--f-display)] text-2xl font-bold">{t}</h3>
                <p className="mt-1 max-w-lg text-[var(--ink)]/70">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 05 Departures */}
      <section id="departures" className="scroll-mt-32 bg-[var(--paper2)] px-5 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl">
          <div data-reveal className="okg-reveal">
            <Kicker n="05">Departures board</Kicker>
            <h2 className="mt-3 font-display-f text-[clamp(2.2rem,1.4rem+3.5vw,4.5rem)]">Next <span className="text-[var(--red)]">departures.</span></h2>
          </div>
          {departures.length === 0 ? (
            <p className="mt-8 rounded-[6px] bg-[var(--paper)] p-6">No open departures right now. Ask OkGhumo and the operator will suggest a date.</p>
          ) : (
            <div data-reveal className="okg-reveal mt-10 overflow-hidden rounded-[6px] border border-[var(--ink)]/12 bg-[var(--paper)]">
              <table className="w-full text-left text-sm">
                <thead className="hidden bg-[var(--ink)] font-[family-name:var(--f-mono)] text-xs uppercase tracking-wider text-[var(--paper)] sm:table-header-group">
                  <tr><th className="px-5 py-3 font-normal">Adventure</th><th className="px-5 py-3 font-normal">Departs</th><th className="px-5 py-3 font-normal">Price</th><th className="px-5 py-3 font-normal">Seats</th><th className="px-5 py-3" /></tr>
                </thead>
                <tbody>
                  {departures.map((d) => {
                    const a = activities.find((x) => x.id === d.activityId);
                    const full = d.seatsLeft === 0;
                    return (
                      <tr key={d.id} className="grid grid-cols-2 gap-1 border-t border-[var(--ink)]/10 px-5 py-4 transition-colors hover:bg-[var(--paper2)]/60 sm:table-row sm:px-0">
                        <td className="col-span-2 font-semibold sm:px-5 sm:py-3">
                          <span className="flex items-center gap-3"><Thumb id={d.activityId} />{d.activity}</span>
                        </td>
                        <td className="font-[family-name:var(--f-mono)] sm:px-5">{d.date} · {d.time}</td>
                        <td className="text-right sm:px-5 sm:text-left">{d.price ? `${rs(d.price)} ${d.unit === "per_person" ? "pp" : ""}` : d.price === 0 ? "Free" : "On request"}</td>
                        <td className="sm:px-5">
                          <span className="inline-flex items-center gap-2"><span className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--ink)]/10"><span className="block h-full bg-[var(--moss)]" style={{ width: `${(d.seatsLeft / d.capacity) * 100}%` }} /></span>{d.seatsLeft} left</span>
                        </td>
                        <td className="text-right sm:px-5">
                          {a && (full ? (
                            <button type="button" onClick={() => ask(`${d.activity} on ${d.date} at ${d.time} is full. Put me on the waitlist and suggest another slot?`, d.operatorId)} className="okg-btn okg-btn-quiet">Waitlist</button>
                          ) : (
                            <button type="button" onClick={() => setReserve({ activity: a, departure: d })} className="okg-btn okg-btn-red">Reserve</button>
                          ))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* 06 Regions */}
      <section id="regions" className="okg-contour scroll-mt-32 px-5 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl">
          <div data-reveal className="okg-reveal">
            <Kicker n="06">Where next?</Kicker>
            <h2 className="mt-3 font-display-f text-[clamp(2.2rem,1.4rem+3.5vw,4.5rem)]">Pick a region. <br />We’ll show you <span className="text-[var(--red)]">everything</span> there.</h2>
          </div>
          <div role="tablist" aria-label="Regions" className="mt-8 flex flex-wrap gap-2">
            {operators.map((o) => (
              <button key={o.id} role="tab" aria-selected={region === o.id} onClick={() => setRegion(o.id)} className={`min-h-11 rounded-full border px-5 text-sm font-semibold transition-colors ${region === o.id ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]" : "border-[var(--ink)]/20 hover:border-[var(--ink)]"}`}>
                {o.location.split(",")[0]}
              </button>
            ))}
          </div>
          <div className="mt-8 grid gap-6 lg:grid-cols-[5fr_7fr]" role="tabpanel">
            <div key={region} className="okg-swap relative min-h-72 overflow-hidden rounded-[6px]">
              <img src={ACTIVITY_PHOTOS[REGION_LEAD[region]]?.src ?? REGION_IMG[region] ?? IMG("ridge-banner")} alt="" width={1280} height={853} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              <Credit id={REGION_LEAD[region]} className="top-2 bottom-auto" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1B1F23]/85 to-transparent p-6 text-[var(--paper)]">
                <p className="font-[family-name:var(--f-mono)] text-xs uppercase tracking-wider opacity-80">{operators.find((o) => o.id === region)?.name}</p>
                <p className="font-[family-name:var(--f-display)] text-3xl font-bold">{operators.find((o) => o.id === region)?.location}</p>
              </div>
            </div>
            <ul key={`${region}-list`} className="okg-swap grid content-start gap-2">
              {regionActivities.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[var(--ink)]/12 bg-[var(--paper)] p-4">
                  <div className="flex items-center gap-3">
                    <Thumb id={a.id} />
                    <div>
                    <p className="font-semibold">{a.name}</p>
                    <p className="font-[family-name:var(--f-mono)] text-xs text-[var(--ink)]/60">{a.rule ?? a.category}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-[family-name:var(--f-display)] text-lg font-bold">{a.price == null ? "On request" : a.price === 0 ? "Free" : rs(a.price)}</span>
                    <button type="button" onClick={() => setReserve({ activity: a })} className="okg-btn okg-btn-red">Reserve</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <Footer requests={requests} onOpenChat={() => setChatOpen(true)} />

      {/* Floating chat button */}
      <button type="button" onClick={() => setChatOpen(true)} className="okg-fab fixed bottom-5 right-5 z-40 inline-flex min-h-14 items-center gap-2 rounded-full bg-[var(--red)] px-5 font-semibold text-white shadow-[0_12px_30px_-10px_rgb(211_58_44/.7)]" aria-label="Open the OkGhumo chat">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
        Ask OkGhumo
      </button>

      {/* Chat slide-over (kept mounted after first open so the conversation survives closing) */}
      <ChatDrawer open={chatOpen} onClose={() => setChatOpen(false)}>
        <CustomerChat panel name={name} operators={operators} requests={requests} activities={activities} askRef={askRef} />
      </ChatDrawer>

      {reserve && <ReserveDrawer key={reserve.activity.id + (reserve.departure?.id ?? "")} {...reserve} departures={departures} onClose={() => setReserve(null)} onSend={(text, op) => { setReserve(null); ask(text, op); }} />}
    </div>
  );
}

function ChatDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true); // mount on first open, then keep the conversation alive
  if (!mounted) return null;
  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div className={`absolute inset-0 bg-[#1B1F23]/50 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label="Chat with OkGhumo" className={`absolute inset-y-0 right-0 flex w-full max-w-[460px] flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${open ? "translate-x-0" : "translate-x-full"}`}>
        <button type="button" onClick={onClose} className="absolute right-3 top-3 z-20 grid size-10 place-items-center rounded-full bg-white/90 text-lg shadow" aria-label="Close chat">✕</button>
        <div className="min-h-0 flex-1">{children}</div>
      </aside>
    </div>
  );
}

function ReserveDrawer({
  activity,
  departure,
  departures,
  onClose,
  onSend,
}: {
  activity: DeskActivity;
  departure?: Departure;
  departures: Departure[];
  onClose: () => void;
  onSend: (text: string, operatorId: string) => void;
}) {
  const options = departures.filter((d) => d.activityId === activity.id);
  const [when, setWhen] = useState(departure ? `${departure.date} at ${departure.time}` : options[0] ? `${options[0].date} at ${options[0].time}` : "");
  const [customDate, setCustomDate] = useState("");
  const [people, setPeople] = useState(2);
  const [ages, setAges] = useState("");
  const [error, setError] = useState("");
  const perPerson = activity.unit === "per_person" && activity.price != null;
  const total = perPerson ? activity.price! * people : null;
  const firstField = useRef<HTMLSelectElement | HTMLInputElement | null>(null);
  useEffect(() => firstField.current?.focus(), []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const date = when === "other" || !when ? customDate.trim() : when;
    if (!date) return setError("Pick a departure or type a date.");
    if (people < 1 || people > 30) return setError("Between 1 and 30 people, please.");
    const agesPart = ages.trim() ? ` Ages and weights: ${ages.trim()}.` : "";
    onSend(`I want to book ${activity.name} on ${date} for ${people} ${people === 1 ? "person" : "people"}.${agesPart} Please request the seats.`, activity.operatorId);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="reserve-title">
      <div className="absolute inset-0 bg-[#1B1F23]/55" onClick={onClose} />
      <form onSubmit={submit} noValidate className="okg-rise relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[14px] bg-[var(--paper)] p-6 sm:max-w-lg sm:rounded-[10px]">
        <button type="button" onClick={onClose} className="absolute right-4 top-4 grid size-10 place-items-center rounded-full hover:bg-[var(--paper2)]" aria-label="Close">✕</button>
        <p className="font-[family-name:var(--f-mono)] text-xs uppercase tracking-wider text-[var(--moss)]">Seat request</p>
        <h2 id="reserve-title" className="mt-1 font-[family-name:var(--f-display)] text-3xl font-extrabold leading-tight">Hold your <span className="text-[var(--red)]">place.</span></h2>
        <p className="mt-2 text-sm text-[var(--ink)]/70">{activity.name} · {activity.location}. OkGhumo checks the rules and free seats, then the operator approves. You pay after approval.</p>

        <label className="mt-5 grid gap-1.5 text-sm font-semibold">
          Departure
          {options.length ? (
            <select ref={(el) => { firstField.current = el; }} value={when} onChange={(e) => setWhen(e.target.value)} className="okg-field">
              {options.map((d) => <option key={d.id} value={`${d.date} at ${d.time}`} disabled={d.seatsLeft === 0}>{d.date} · {d.time} — {d.seatsLeft ? `${d.seatsLeft} seats left` : "full"}</option>)}
              <option value="other">Another date…</option>
            </select>
          ) : (
            <input ref={(el) => { firstField.current = el; }} value={customDate} onChange={(e) => setCustomDate(e.target.value)} placeholder="e.g. this Saturday morning" className="okg-field" />
          )}
        </label>
        {options.length > 0 && when === "other" && (
          <input value={customDate} onChange={(e) => setCustomDate(e.target.value)} placeholder="e.g. 14 December, morning" aria-label="Preferred date" className="okg-field mt-2" />
        )}

        <div className="mt-4 grid gap-1.5 text-sm font-semibold">
          <span id="people-label">Travellers</span>
          <div className="flex items-center gap-3" role="group" aria-labelledby="people-label">
            <button type="button" onClick={() => setPeople((p) => Math.max(1, p - 1))} className="grid size-11 place-items-center rounded-full border border-[var(--ink)]/20 text-xl" aria-label="One fewer">−</button>
            <output aria-live="polite" className="w-10 text-center font-[family-name:var(--f-display)] text-2xl font-bold">{people}</output>
            <button type="button" onClick={() => setPeople((p) => Math.min(30, p + 1))} className="grid size-11 place-items-center rounded-full border border-[var(--ink)]/20 text-xl" aria-label="One more">+</button>
          </div>
        </div>

        <label className="mt-4 grid gap-1.5 text-sm font-semibold">
          Ages and weights <span className="font-normal text-[var(--ink)]/60">(optional — lets us check the rules{activity.rule ? `: ${activity.rule}` : ""})</span>
          <input value={ages} onChange={(e) => setAges(e.target.value)} placeholder="e.g. 24 yrs 70 kg, 19 yrs 55 kg" className="okg-field" maxLength={300} />
        </label>

        <dl className="mt-5 grid gap-1 rounded-[6px] bg-[var(--paper2)] p-4 text-sm" aria-live="polite">
          <div className="flex justify-between"><dt>Price</dt><dd>{activity.price == null ? "Operator quotes" : activity.price === 0 ? "Free" : `${rs(activity.price)} ${unitLabel(activity.unit)}`}</dd></div>
          <div className="flex justify-between text-base font-bold"><dt>Estimated total</dt><dd>{total != null ? rs(total) : "Confirmed by the operator"}</dd></div>
          <div className="flex justify-between text-[var(--ink)]/70"><dt>Pay today</dt><dd>₹0 — pay after approval</dd></div>
        </dl>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-[var(--red)]">{error}</p>}
        <button type="submit" className="okg-btn okg-btn-red mt-5 w-full justify-center">Send request to the operator</button>
      </form>
    </div>
  );
}

function Footer({ requests, onOpenChat }: { requests: DeskRequest[]; onOpenChat: () => void }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "bad" | "ok">("idle");
  return (
    <footer className="bg-[var(--ink)] px-5 py-16 text-[var(--paper)]">
      <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-3">
        <div>
          <p className="font-[family-name:var(--f-display)] text-3xl font-extrabold">OKGHUMO</p>
          <p className="mt-3 max-w-xs text-sm text-[var(--paper)]/70">Adventure bookings across Rishikesh, Bir-Billing, Manali, the coast and Rajasthan. The bot checks, a human approves.</p>
          <p className="mt-4 font-[family-name:var(--f-mono)] text-xs text-[var(--paper)]/50">Concept demo · prices from the operators’ demo data</p>
        </div>
        <div>
          <p className="font-semibold">Your requests</p>
          <p className="mt-2 text-sm text-[var(--paper)]/70">{requests.length ? `${requests.length} request${requests.length === 1 ? "" : "s"} with the operators.` : "Nothing sent yet."}</p>
          <button type="button" onClick={onOpenChat} className="okg-link mt-3 text-sm font-semibold text-[var(--ochre)]">Open chat and requests →</button>
        </div>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            // No newsletter endpoint yet: validate and confirm locally, send nothing.
            setState(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "ok" : "bad");
          }}
        >
          <label htmlFor="notes-email" className="font-semibold">Field notes</label>
          <p className="mt-1 text-sm text-[var(--paper)]/70">One letter a month: new slots, season openings, no spam.</p>
          {state === "ok" ? (
            <p role="status" className="mt-4 text-sm text-[var(--ochre)]">Subscribed. The next letter leaves on the first Monday.</p>
          ) : (
            <div className="mt-4 flex gap-2">
              <input id="notes-email" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setState("idle"); }} onBlur={() => email && setState(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "idle" : "bad")} aria-invalid={state === "bad"} aria-describedby="notes-err" placeholder="you@example.com" className="min-h-11 min-w-0 flex-1 rounded-full bg-[var(--paper)]/10 px-4 text-sm outline-none ring-[var(--ochre)] focus:ring-2" />
              <button type="submit" className="okg-btn okg-btn-red">Subscribe</button>
            </div>
          )}
          <p id="notes-err" role="alert" className="mt-2 min-h-5 text-sm text-[#ff9b8f]">{state === "bad" ? "That email does not look right." : ""}</p>
        </form>
      </div>
    </footer>
  );
}
