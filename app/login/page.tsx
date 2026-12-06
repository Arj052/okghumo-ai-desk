import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Suspense } from "react";
import { QuoteRotator } from "@/components/auth/QuoteRotator";
import { SignInPanel } from "@/components/auth/SignInPanel";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Sign in — OkGhumo AI Desk" };

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--f-display", display: "swap" });
const text = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-text", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400"], variable: "--f-mono", display: "swap" });
const M = "https://www.draftly.space/preset-sites/farthest/media";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const errors: Record<string, string> = {
  start: "We couldn't start Google sign-in. Please try again.",
  callback: "Sign-in didn't finish. Please try again.",
};

async function SignInBox({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = safeNext(one(params.next));
  const error = errors[one(params.error) ?? ""];

  return <SignInPanel next={next === "/" ? "" : next} error={error ?? null} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className={`okg-farthest ${display.variable} ${text.variable} ${mono.variable} grid min-h-dvh bg-[var(--paper)] text-[var(--ink)] lg:grid-cols-[1.1fr_1fr]`}>
      {/* Visual side: hero film, contour lines and rotating quotes */}
      <section className="relative isolate flex min-h-[46dvh] flex-col justify-between overflow-hidden p-6 text-[var(--paper)] sm:p-10 lg:min-h-dvh">
        <video className="absolute inset-0 -z-10 h-full w-full object-cover" src={`${M}/hero.mp4`} poster={`${M}/img/mobile-hero-1920.webp`} autoPlay muted loop playsInline preload="metadata" aria-hidden />
        <div className="absolute inset-0 -z-10 bg-gradient-to-tr from-[#1B1F23]/85 via-[#1B1F23]/45 to-[#1B1F23]/20" />
        <svg className="okg-spin pointer-events-none absolute -right-24 -top-24 -z-10 h-[34rem] w-[34rem] opacity-25" viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="0.6" aria-hidden>
          {[90, 74, 58, 44, 30, 18].map((r) => <circle key={r} cx="100" cy="100" r={r} />)}
        </svg>
        <div className="okg-hero-in flex items-center justify-between">
          <span className="font-[family-name:var(--f-display)] text-xl font-extrabold tracking-tight"><img src="/mascot.png" alt="" aria-hidden="true" width={32} height={32} className="mr-2 inline-block size-10 rounded-full bg-white/90 p-0.5 align-middle object-contain" />OKGHUMO</span>
          <span className="font-[family-name:var(--f-mono)] text-[11px] tracking-[0.18em]">N 30°05′ · E 078°16′</span>
        </div>
        <div className="okg-hero-in max-w-xl py-10" style={{ animationDelay: "120ms" }}>
          <QuoteRotator />
        </div>
        <ul className="okg-hero-in hidden gap-8 font-[family-name:var(--f-mono)] text-xs tracking-[0.12em] sm:flex" style={{ animationDelay: "240ms" }}>
          <li><span className="block font-[family-name:var(--f-display)] text-3xl font-extrabold tracking-tight">31</span>ACTIVITIES</li>
          <li><span className="block font-[family-name:var(--f-display)] text-3xl font-extrabold tracking-tight">4</span>REGIONS</li>
          <li><span className="block font-[family-name:var(--f-display)] text-3xl font-extrabold tracking-tight">₹0</span>TO PAY UPFRONT</li>
        </ul>
      </section>

      {/* Form side */}
      <section className="okg-contour flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="okg-hero-in w-full max-w-md" style={{ animationDelay: "180ms" }}>
          <p className="font-[family-name:var(--f-mono)] text-xs tracking-[0.18em] text-[var(--red)]">01 / SIGN IN</p>
          <h1 className="mt-3 font-[family-name:var(--f-display)] text-[clamp(2.4rem,1.6rem+3vw,3.6rem)] font-extrabold leading-[0.95] tracking-[-0.03em]">
            Go <span className="text-[var(--red)]">further.</span>
            <br />Start here.
          </h1>
          <p className="mt-3 text-lg text-[var(--ink)]/75">Customers and travel agencies plan trips. Operators and owners approve them. One sign-in for both.</p>
          <div className="mt-7 rounded-3xl border border-[var(--ink)]/10 bg-white/90 p-5 shadow-[0_24px_60px_-30px_rgba(27,31,35,.45)] backdrop-blur sm:p-6">
            <Suspense fallback={<p className="text-lg">Loading…</p>}>
              <SignInBox searchParams={searchParams} />
            </Suspense>
          </div>
          <p className="mt-5 text-sm text-[var(--ink)]/60">We text or email you a one-time code — no password to remember. Google sign-in is limited to the team while it&apos;s in testing.</p>
        </div>
      </section>
    </main>
  );
}
