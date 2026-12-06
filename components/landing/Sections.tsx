import Link from "next/link";
import { media } from "@/lib/design-tokens";
import { customerSays, faq, finalCta, footer, handles, included, operatorsSection, promises } from "@/lib/landing/copy";
import {
  activitySummaries,
  demoToday,
  languageName,
  operators,
  seatsOn,
  summaryById,
} from "@/lib/landing/data";
import { ActivityList } from "./ActivityList";
import { BackgroundVideo } from "./BackgroundVideo";
import { Logo } from "./Header";
import { OperatorList } from "./OperatorList";
import { SectionHead, T } from "./Text";

const wrap = "mx-auto max-w-[90rem] px-5 md:px-10";

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/* ---------- 02 What it handles (the reference's departures) ---------- */

export function Handles() {
  return (
    <section id="handles" aria-labelledby="handles-title" className="bg-bg py-24 md:py-36">
      <div className={wrap}>
        <SectionHead
          id="handles-title"
          number={handles.number}
          label={handles.label}
          line1={handles.titleLine1}
          line2={handles.titleLine2}
          intro={handles.intro}
        />

        <ul className="mt-14 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {handles.cards.map((card, i) => {
            const a = summaryById(card.activityId);
            const open = seatsOn(card.activityId, demoToday).find((s) => (s.seatsLeft ?? 0) > 0);
            const byAi = card.handledBy === "ai";
            return (
              <li
                key={card.activityId}
                className="reveal group flex flex-col overflow-hidden rounded-2xl border border-border bg-white p-3 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-rose-border hover:shadow-lg"
                style={{ ["--delay" as string]: `${i * 60}ms` }}
              >
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-mist">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={card.image}
                    alt={card.imageAlt}
                    width={900}
                    height={1125}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                  <p
                    className={`label absolute left-3 top-3 flex items-center gap-2 rounded-full px-2.5 py-1 ${
                      byAi ? "bg-white/95 text-fg shadow-xs" : "bg-red text-white shadow-xs"
                    }`}
                  >
                    <span aria-hidden="true" className={`size-1.5 rounded-full ${byAi ? "bg-emerald-500" : "bg-white"}`} />
                    {byAi ? handles.answered : handles.sentToYou}
                  </p>
                  <p className="label absolute right-3 top-3 rounded-full bg-fg/75 px-2.5 py-1 text-white backdrop-blur-xs">{card.tag}</p>
                </div>

                <div className="flex flex-1 flex-col px-2 pb-2 pt-5">
                  <p className="label flex justify-between gap-3 text-slate">
                    <span>{a.operatorName}</span>
                    <span>{a.location}</span>
                  </p>
                  <h3 className="mt-2 font-display text-2xl leading-tight">{a.name}</h3>
                  <blockquote className="mt-3 font-display text-lg italic leading-snug text-teal">
                    “{customerSays(card.scenarioId)}”
                  </blockquote>
                  <p className="mt-3 text-sm leading-relaxed text-slate">
                    <T c={card.outcome} />
                  </p>

                  <p className="label mt-5 text-slate">
                    {a.durationLabel}
                    {handles.capacity(card.activityId) && <> / {handles.capacity(card.activityId)}</>}
                  </p>
                  <div className="mt-auto flex items-end justify-between gap-3 border-t border-fg/10 pt-4">
                    <p className="text-sm">{a.priceLabel}</p>
                    {open && (
                      <p className="label shrink-0 text-red">
                        {open.seatsLeft} seats, {open.time} {shortDate(demoToday)}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <ActivityList
          activities={activitySummaries}
          operators={operators.map(({ id, name }) => ({ id, name }))}
          labels={{
            seeAll: handles.seeAll,
            hideAll: handles.hideAll,
            filterAll: handles.filterAll,
            verified: handles.verified,
            unverified: handles.unverified,
          }}
        />
      </div>
    </section>
  );
}

/* ---------- 03 The rules it keeps (the reference's "small boats" numbers) ---------- */

export function Promises() {
  return (
    <section aria-labelledby="promises-title" className="bg-bg-soft py-24 md:py-36">
      <div className={wrap}>
        <SectionHead
          id="promises-title"
          number={promises.number}
          label={promises.label}
          line1={promises.titleLine1}
          line2={promises.titleLine2}
        />
        <dl className="mt-14 border-t border-fg/15">
          {promises.items.map((p, i) => (
            <div
              key={p.label}
              className="reveal grid grid-cols-[minmax(5rem,auto)_1fr] gap-x-8 border-b border-fg/15 py-8 md:grid-cols-[1fr_1fr] md:py-10"
              style={{ ["--delay" as string]: `${i * 60}ms` }}
            >
              <dt className="font-display text-(length:--text-stat) font-light leading-none">{p.value}</dt>
              <dd className="self-center">
                <p className="label text-red">{p.label}</p>
                <p className="mt-2 max-w-md leading-relaxed">
                  <T c={p.body} />
                </p>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ---------- 04 Demo operators (the reference's guides) ---------- */

export function Operators() {
  return (
    <section id="operators" aria-labelledby="operators-title" className="bg-bg py-24 md:py-36">
      <div className={wrap}>
        <SectionHead
          id="operators-title"
          number={operatorsSection.number}
          label={operatorsSection.label}
          line1={operatorsSection.titleLine1}
          line2={operatorsSection.titleLine2}
          intro={operatorsSection.intro}
        />
        <OperatorList
          rows={operators.map((o) => ({
            id: o.id,
            name: o.name,
            owner: o.owner,
            location: o.location,
            activities: o.activityCount,
            languages: o.languages.map(languageName).join(", "),
          }))}
          image={operatorsSection.image}
          imageAlt={operatorsSection.imageAlt}
          activitiesLabel={operatorsSection.activities}
          speaksLabel={operatorsSection.speaks}
        />
      </div>
    </section>
  );
}

/* ---------- 05 What an operator gets (the reference's "what is included") ---------- */

export function Included() {
  return (
    <section aria-labelledby="included-title" className="bg-mist py-24 md:py-36">
      <div className={`${wrap} grid gap-12 md:grid-cols-2 md:gap-20`}>
        <div>
          <SectionHead
            id="included-title"
            number={included.number}
            label={included.label}
            line1={included.titleLine1}
            line2={included.titleLine2}
            intro={included.intro}
          />
          <ol className="mt-10 border-t border-fg/15">
            {included.items.map((item, i) => (
              <li
                key={item.title.text}
                className="reveal grid grid-cols-[2rem_1fr] gap-x-4 border-b border-fg/15 py-5"
                style={{ ["--delay" as string]: `${i * 50}ms` }}
              >
                <span className="label pt-1.5 text-red">0{i + 1}</span>
                <div>
                  <p className="font-display text-xl">
                    <T c={item.title} />
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-slate">
                    <T c={item.body} />
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <figure className="reveal relative aspect-[4/5] self-start overflow-hidden bg-teal md:sticky md:top-[calc(var(--header-h)+2rem)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={included.image}
            alt={included.imageAlt}
            width={1200}
            height={1500}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        </figure>
      </div>
    </section>
  );
}

/* ---------- 06 Questions ---------- */

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="bg-mist pb-24 md:pb-36">
      <div className={wrap}>
        <div className="reveal">
          <div className="mb-6 h-px w-full max-w-sm bg-fg/15" />
          <p className="label mb-4 text-slate">
            <span className="text-red">{faq.number}</span>
            <span aria-hidden="true"> | </span>
            {faq.label}
          </p>
          <h2 id="faq-title" className="font-display text-(length:--text-h2) leading-[1.04] tracking-[-0.015em]">
            <T c={faq.title} />
          </h2>
        </div>
        <div className="mt-12 border-t border-fg/20">
          {faq.items.map((item) => (
            <details key={item.q} className="group border-b border-fg/20">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 font-display text-xl [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden="true"
                  className="relative size-4 shrink-0 before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-current after:absolute after:inset-y-0 after:left-1/2 after:w-px after:bg-current after:transition-transform after:duration-200 group-open:after:rotate-90"
                />
              </summary>
              <p className="max-w-2xl pb-6 leading-relaxed text-slate">
                <T c={item.a} />
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Final call to action (the reference's aurora block) ---------- */

export function FinalCta() {
  return (
    <section id="cta" aria-labelledby="cta-title" className="relative isolate overflow-hidden bg-fg py-28 text-bg md:py-44">
      <div className="absolute inset-0 -z-10">
        <BackgroundVideo src={media.auroraVideo} poster={media.ctaDusk} className="size-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-r from-fg via-fg/70 to-fg/20" />
      </div>
      <div className={wrap}>
        <div className="reveal max-w-2xl">
          <p className="label flex items-center gap-3 text-bg/80">
            <span aria-hidden="true" className="h-px w-8 bg-red" />
            <T c={finalCta.eyebrow} />
          </p>
          <h2 id="cta-title" className="mt-5 font-display text-(length:--text-h2) font-light leading-[1.02]">
            <T c={finalCta.titleLine1} />
            <br />
            <em className="italic">
              <T c={finalCta.titleLine2} />
            </em>
          </h2>
          <p className="mt-6 max-w-lg leading-relaxed text-bg/80">
            <T c={finalCta.body} />
          </p>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
            <Link
              href={finalCta.primary.href}
              className="group inline-flex min-h-14 items-center justify-between gap-8 bg-red px-6 transition-[filter] hover:brightness-110 active:brightness-95"
            >
              {finalCta.primary.label}
              <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
                →
              </span>
            </Link>
            <Link
              href={finalCta.secondary.href}
              className="inline-flex min-h-11 items-center self-start border-b border-bg/50 text-sm hover:border-bg sm:self-auto"
            >
              {finalCta.secondary.label}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Footer ---------- */

export function Footer() {
  return (
    <footer className="bg-fg pb-[calc(2rem+env(safe-area-inset-bottom))] pt-14 text-bg">
      <div className={`${wrap} grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]`}>
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-bg/70">
            <T c={footer.tagline} />
          </p>
        </div>
        <nav aria-label="Footer">
          <p className="label text-bg/50">Product</p>
          <ul className="mt-4 space-y-1 text-sm">
            <li>
              <Link href="/operator" className="inline-flex min-h-11 items-center hover:text-bg/70">
                Operator dashboard
              </Link>
            </li>
            <li>
              <Link href="/customer" className="inline-flex min-h-11 items-center hover:text-bg/70">
                Customer chat
              </Link>
            </li>
          </ul>
        </nav>
        <div>
          <p className="label inline-flex items-center gap-2 border border-bg/25 px-2 py-1 text-bg/80">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-red" />
            {footer.demoLabel}
          </p>
          <p className="mt-4 max-w-xs text-xs leading-relaxed text-bg/50">{footer.draftNote}</p>
        </div>
      </div>
    </footer>
  );
}
