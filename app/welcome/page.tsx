import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import { operators } from "@/lib/landing/data";
import { chooseRole } from "@/lib/session-actions";
import { RoleFields } from "@/components/auth/RoleFields";

export const metadata: Metadata = { title: "Create your account — OkGhumo AI Desk" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const errors: Record<string, string> = {
  name: "Please enter your name (at least 2 letters).",
  pick: "Please choose how you'll use OkGhumo. Operators also pick their business.",
  save: "We couldn't save that. Please try again.",
};

async function CreateAccount({ searchParams }: { searchParams: PageProps<"/welcome">["searchParams"] }) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  const error = errors[one(params.error) ?? ""];

  return (
    <>
      <p className="inline-block rounded-full border-2 border-fg bg-lime px-3 py-1 text-base font-bold">Step 1 of 2</p>
      <h1 className="mt-4 font-display text-5xl leading-tight">Create your account</h1>
      <p className="mt-3 text-xl text-slate">Tell us who you are and we&apos;ll open the right desk.</p>
      {error && (
        <p role="alert" className="mt-6 rounded-xl border-2 border-red bg-white p-4 text-lg">
          {error}
        </p>
      )}

      <form action={chooseRole} noValidate className="mt-8 grid gap-8">
        <label className="grid max-w-xl gap-2 text-xl font-semibold">
          Your name
          <input name="name" required minLength={2} maxLength={80} autoComplete="name" defaultValue={user?.displayName ?? ""} className="min-h-14 rounded-xl border-2 border-fg bg-white px-4 text-xl font-normal" />
        </label>

        <RoleFields
          initialRole={user?.role ?? null}
          initialOperator={user?.operatorId ?? null}
          operators={operators.map((o) => ({ id: o.id, name: o.name, location: o.location }))}
        />

        <button type="submit" className="min-h-14 justify-self-start rounded-2xl border-2 border-fg bg-fg px-10 text-xl font-bold text-bg">
          Continue
        </button>
      </form>
    </>
  );
}

export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-5 py-12">
        <Suspense fallback={<p className="text-xl">Loading…</p>}>
          <CreateAccount searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
