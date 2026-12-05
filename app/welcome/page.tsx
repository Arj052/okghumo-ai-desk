import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import { operators } from "@/lib/landing/data";
import { chooseRole } from "@/lib/session-actions";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Welcome — OkGhumo AI Desk" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const errors: Record<string, string> = {
  pick: "Please pick which business you manage.",
  save: "We couldn't save that. Please try again.",
};

async function ChooseRole({ searchParams }: { searchParams: PageProps<"/welcome">["searchParams"] }) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  const next = safeNext(one(params.next), "");
  const error = errors[one(params.error) ?? ""];

  return (
    <>
      <h1 className="font-display text-5xl leading-tight">
        Welcome{user?.displayName ? `, ${user.displayName.split(" ")[0]}` : ""}
      </h1>
      <p className="mt-4 text-xl text-slate">Who are you? We&apos;ll open the right desk. You can change this later.</p>
      {error && (
        <p role="alert" className="mt-6 rounded-md border-2 border-red bg-white p-4 text-lg">
          {error}
        </p>
      )}

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        <form action={chooseRole} className="flex flex-col rounded-3xl border-2 border-fg bg-white p-6 transition-transform hover:-translate-y-1 hover:pop">
          <input type="hidden" name="role" value="customer" />
          <input type="hidden" name="next" value={next} />
          <span className="text-5xl hover-wiggle w-fit" aria-hidden="true">🤙</span>
          <h2 className="mt-3 text-3xl font-semibold">Customer</h2>
          <p className="mt-2 text-lg text-slate">I want to raft, jump and fly. Let&apos;s go.</p>
          <button type="submit" className="mt-auto min-h-14 rounded-2xl border-2 border-fg bg-hero px-6 text-xl font-bold text-white pop max-lg:mt-6">
            Open my desk
          </button>
        </form>

        <form action={chooseRole} className="flex flex-col rounded-3xl border-2 border-fg bg-white p-6 transition-transform hover:-translate-y-1 hover:pop">
          <input type="hidden" name="role" value="agency" />
          <input type="hidden" name="next" value={next} />
          <span className="text-5xl hover-wiggle w-fit" aria-hidden="true">🧳</span>
          <h2 className="mt-3 text-3xl font-semibold">Travel agency</h2>
          <p className="mt-2 text-lg text-slate">I book groups and need quick prices, slots and rules.</p>
          <button type="submit" className="mt-auto min-h-14 rounded-2xl border-2 border-fg bg-teal px-6 text-xl font-bold text-white pop max-lg:mt-6">
            Open agency desk
          </button>
        </form>

        <form action={chooseRole} className="flex flex-col rounded-3xl border-2 border-fg bg-white p-6 transition-transform hover:-translate-y-1 hover:pop">
          <input type="hidden" name="role" value="operator" />
          <input type="hidden" name="next" value={next} />
          <span className="text-5xl hover-wiggle w-fit" aria-hidden="true">🛟</span>
          <h2 className="mt-3 text-3xl font-semibold">Operator / owner</h2>
          <p className="mt-2 text-lg text-slate">I run the activities and confirm bookings.</p>
          <fieldset className="mt-5">
            <legend className="text-lg font-medium">Which business do you manage?</legend>
            <div className="mt-3 grid gap-2">
              {operators.map((o) => (
                <label
                  key={o.id}
                  className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 border-fg/30 px-4 text-lg has-checked:border-fg has-checked:bg-lime"
                >
                  <input type="radio" name="operatorId" value={o.id} required className="size-5 accent-fg" />
                  <span>
                    {o.name} <span className="text-slate">· {o.location}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="mt-3 text-base text-slate">Demo shortcut: in a real product the business would be verified.</p>
          <button type="submit" className="mt-6 min-h-14 rounded-2xl border-2 border-fg bg-fg px-6 text-xl font-bold text-bg pop">
            Open my dashboard
          </button>
        </form>
      </div>
    </>
  );
}

export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-5 py-12">
        <Suspense fallback={<p className="text-xl">Loading…</p>}>
          <ChooseRole searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
