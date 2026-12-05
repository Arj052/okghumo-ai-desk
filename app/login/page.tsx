import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Sign in — OkGhumo AI Desk" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const errors: Record<string, string> = {
  start: "We couldn't start Google sign-in. Please try again.",
  callback: "Sign-in didn't finish. Please try again.",
};

async function SignInBox({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = safeNext(one(params.next));
  const error = errors[one(params.error) ?? ""];
  const forOperator = next.startsWith("/operator");

  return (
    <>
      <h1 className="font-display text-5xl leading-tight">{forOperator ? "Operator sign-in" : "Sign in"}</h1>
      <p className="mt-4 text-xl leading-relaxed text-slate">
        {forOperator
          ? "Sign in with Google to open your dashboard."
          : "You can chat without signing in. Sign in with Google to keep your chats and requests."}
      </p>
      {error && (
        <p role="alert" className="mt-6 rounded-md border-2 border-red bg-white p-4 text-lg">
          {error}
        </p>
      )}
      <a
        href={`/auth/sign-in?next=${encodeURIComponent(next)}`}
        className="mt-8 inline-flex min-h-14 items-center justify-center gap-3 rounded-md bg-fg px-6 text-xl font-medium text-bg hover:bg-teal"
      >
        <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-white font-bold text-fg">
          G
        </span>
        Continue with Google
      </a>
      {!forOperator && (
        <Link href="/customer" className="mt-6 self-start text-lg underline">
          Chat without signing in
        </Link>
      )}
      <p className="mt-10 text-base text-slate">
        The Google app is in testing: only the team&apos;s test accounts can sign in.
      </p>
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-xl flex-col px-5 py-16">
        <Suspense fallback={<p className="text-xl">Loading…</p>}>
          <SignInBox searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
