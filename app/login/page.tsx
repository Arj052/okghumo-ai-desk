import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInPanel } from "@/components/auth/SignInPanel";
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

  return <SignInPanel next={next === "/" ? "" : next} error={error ?? null} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="min-h-screen bg-bg">
      <div className="border-b-2 border-fg bg-hero px-4 pt-8 pb-12 text-white">
        <div className="mx-auto max-w-md">
          <span className="rounded-xl bg-bg px-3 py-1 font-display text-2xl text-fg">OkGhumo</span>
          <h1 className="mt-6 font-display text-4xl leading-tight sm:text-5xl">Your adventure desk starts here.</h1>
          <p className="mt-2 text-lg">Sign in or create an account in seconds.</p>
        </div>
      </div>
      <div className="mx-auto -mt-6 max-w-md px-4 pb-10">
        <div className="rounded-3xl border-2 border-fg bg-white p-5 pop sm:p-6">
          <Suspense fallback={<p className="text-xl">Loading…</p>}>
            <SignInBox searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="mt-6 text-base text-slate">Google sign-in is in testing: only the team&apos;s accounts can use it. Phone and email work for everyone.</p>
      </div>
    </main>
  );
}
