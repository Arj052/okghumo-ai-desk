import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";

/** Top bar for the working app (chat, requests, operator). Clean, airy, high-contrast. */
export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight text-fg">
            <span className="inline-flex size-7 items-center justify-center rounded-lg bg-rose-soft text-red ring-1 ring-rose-border" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                <path d="M13 5v2" />
                <path d="M13 17v2" />
                <path d="M13 11v2" />
              </svg>
            </span>
            <span>Ok<span className="text-red">Ghumo</span></span>
          </Link>
          <span className="rounded-full border border-rose-border bg-rose-soft px-2.5 py-0.5 text-xs font-medium text-red">
            Demo data
          </span>
        </div>
        <Suspense fallback={<div className="h-10" />}>
          <UserArea />
        </Suspense>
      </div>
    </header>
  );
}

async function UserArea() {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null; // Supabase not configured: show the signed-out state
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {user ? (
        <>
          {user.role && (
            <span className="hidden rounded-full border border-rose-border bg-rose-soft px-3 py-1 text-sm sm:inline font-semibold text-red">
              {user.role === "agency" ? "Travel agency" : user.role === "operator" ? "Operator" : "Customer"}
            </span>
          )}
          {user.role === "customer" && (
            <Link href="/customer" className="hidden min-h-10 content-center px-2 sm:block text-sm font-medium text-slate transition-colors hover:text-fg">
              My desk
            </Link>
          )}
          {(user.role === "customer" || user.role === "agency") && (
            <Link href="/customer/tickets" className="hidden min-h-10 content-center px-2 sm:block text-sm font-medium text-slate transition-colors hover:text-fg">
              My requests
            </Link>
          )}
          <Link href="/welcome?change=1" className="min-h-10 content-center px-2 text-sm font-medium text-slate transition-colors hover:text-fg">
            Switch role
          </Link>
          <form action="/auth/sign-out" method="post">
            <button type="submit" className="min-h-10 rounded-full border border-border bg-white px-4 text-sm font-medium text-fg transition-colors hover:bg-mist">
              Sign out
            </button>
          </form>
        </>
      ) : (
        <Link
          href="/login"
          className="inline-flex min-h-10 items-center rounded-full bg-red px-5 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-105"
        >
          Sign in
        </Link>
      )}
    </div>
  );
}
