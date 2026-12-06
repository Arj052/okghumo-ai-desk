import { SubmitButton } from "@/components/ui/SubmitButton";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { config } from "@/lib/config";
import { setPassword } from "@/lib/session-actions";

export const metadata: Metadata = { title: "Set a password — OkGhumo AI Desk" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const errors: Record<string, string> = {
  short: `Use at least ${config.auth.minPasswordLength} characters.`,
  match: "The two passwords don't match.",
  weak: "That password is too easy to guess. Try a longer one.",
  save: "We couldn't save that. Please try again.",
};

async function Form({ searchParams }: { searchParams: PageProps<"/welcome/password">["searchParams"] }) {
  const error = errors[one((await searchParams).error) ?? ""];
  return (
    <>
      <p className="inline-block rounded-full border-2 border-fg bg-lime px-3 py-1 text-base font-bold">Step 2 of 2</p>
      <h1 className="mt-4 font-display text-5xl leading-tight">Set a password</h1>
      <p className="mt-3 text-xl text-slate">Next time, sign in with your email or phone and this password. No code needed.</p>
      {error && (
        <p role="alert" className="mt-6 rounded-xl border-2 border-red bg-white p-4 text-lg">
          {error}
        </p>
      )}
      <form action={setPassword} noValidate className="mt-8 grid max-w-md gap-5">
        <label className="grid gap-2 text-xl font-semibold">
          New password
          <input type="password" name="password" required minLength={config.auth.minPasswordLength} maxLength={200} autoComplete="new-password" className="min-h-14 rounded-xl border-2 border-fg bg-white px-4 text-xl font-normal" />
        </label>
        <label className="grid gap-2 text-xl font-semibold">
          Type it again
          <input type="password" name="confirm" required minLength={config.auth.minPasswordLength} maxLength={200} autoComplete="new-password" className="min-h-14 rounded-xl border-2 border-fg bg-white px-4 text-xl font-normal" />
        </label>
        <p className="text-base text-slate">At least {config.auth.minPasswordLength} characters. We store only a secure hash, never the password itself.</p>
        <SubmitButton className="min-h-14 rounded-2xl border-2 border-fg bg-fg px-8 text-xl font-bold text-bg">Save and open my desk</SubmitButton>
      </form>
    </>
  );
}

export default function PasswordPage({ searchParams }: PageProps<"/welcome/password">) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-5 py-12">
        <Suspense fallback={<p className="text-xl">Loading…</p>}>
          <Form searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
