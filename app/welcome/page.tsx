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
      <p className="mt-4 text-xl text-slate">Who are you? You can change this later.</p>
      {error && (
        <p role="alert" className="mt-6 rounded-md border-2 border-red bg-white p-4 text-lg">
          {error}
        </p>
      )}

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <form action={chooseRole} className="flex flex-col rounded-lg border-2 border-fg bg-white p-6">
          <input type="hidden" name="role" value="operator" />
          <input type="hidden" name="next" value={next} />
          <h2 className="text-3xl font-semibold">I am an operator</h2>
          <p className="mt-2 text-lg text-slate">I run adventure activities and want to see what the AI did.</p>
          <fieldset className="mt-6">
            <legend className="text-lg font-medium">Which business do you manage?</legend>
            <div className="mt-3 grid gap-2">
              {operators.map((o) => (
                <label
                  key={o.id}
                  className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border-2 border-fg/30 px-4 text-lg has-checked:border-fg has-checked:bg-mist"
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
          <button type="submit" className="mt-6 min-h-14 rounded-md bg-fg px-6 text-xl font-medium text-bg hover:bg-teal">
            Open my dashboard
          </button>
        </form>

        <form action={chooseRole} className="flex flex-col rounded-lg border-2 border-fg bg-white p-6">
          <input type="hidden" name="role" value="customer" />
          <input type="hidden" name="next" value={next} />
          <h2 className="text-3xl font-semibold">I am a customer</h2>
          <p className="mt-2 text-lg text-slate">I want to ask about activities, book or change a booking.</p>
          <button
            type="submit"
            className="mt-auto min-h-14 rounded-md border-2 border-fg px-6 text-xl font-medium hover:bg-mist max-md:mt-6"
          >
            Start chatting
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
