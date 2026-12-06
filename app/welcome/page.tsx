import { SubmitButton } from "@/components/ui/SubmitButton";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import { chooseRole } from "@/lib/session-actions";
import { RoleFields } from "@/components/auth/RoleFields";

export const metadata: Metadata = { title: "Create your account — OkGhumo AI Desk" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const errors: Record<string, string> = {
  name: "Please enter your name (at least 2 letters).",
  pick: "Please choose a role. Operators also enter their company name.",
  save: "We couldn't save that. Please try again.",
  code: "That operator access code isn't right. Ask the OkGhumo team for one.",
};

async function CreateAccount({ searchParams }: { searchParams: PageProps<"/welcome">["searchParams"] }) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  const error = errors[one(params.error) ?? ""];

  return (
    <>
      <span className="inline-block rounded-full border border-rose-border bg-rose-soft px-3 py-1 text-xs font-semibold text-red">
        Step 1 of 2
      </span>
      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">Create your account</h1>
      <p className="mt-2 text-base text-slate">Tell us who you are and we&apos;ll open the right workspace.</p>
      {error && (
        <p role="alert" className="mt-5 rounded-xl border border-rose-border bg-rose-soft p-4 text-sm font-semibold text-red">
          {error}
        </p>
      )}

      <form action={chooseRole} noValidate className="mt-8 grid gap-7">
        <label className="grid max-w-xl gap-2 text-base font-semibold text-fg">
          Your name
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            defaultValue={user?.displayName ?? ""}
            className="min-h-12 rounded-xl border border-border bg-white px-4 text-base font-normal text-fg outline-none focus:border-red focus:ring-2 focus:ring-red/15"
          />
        </label>

        <RoleFields initialRole={user?.role ?? null} />

        <SubmitButton className="min-h-12 justify-self-start rounded-full bg-red px-8 text-base font-semibold text-white shadow-sm transition-all hover:brightness-105">Continue</SubmitButton>
      </form>
    </>
  );
}

export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-4xl px-5 py-12">
        <Suspense fallback={<p className="text-base text-slate">Loading…</p>}>
          <CreateAccount searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
