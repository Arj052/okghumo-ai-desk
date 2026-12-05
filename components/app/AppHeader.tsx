import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { DemoSwitch } from "./DemoSwitch";

/** Top bar for the working app (chat, requests, operator). Plain and high-contrast (Q12). */
export function AppHeader() {
  return (
    <header className="border-b-2 border-fg bg-bg">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="font-display text-2xl">
            OkGhumo
          </Link>
          <span className="rounded bg-mist px-2 py-1 text-sm font-medium text-fg">Concept / demo data</span>
        </div>
        <Suspense fallback={<div className="h-11" />}>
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
      <DemoSwitch current={user?.role ?? null} />
      {user ? (
        <>
          {user.role && (
            <span className="rounded-full border-2 border-fg bg-lime px-3 py-1 text-sm font-bold text-fg">
              {user.role === "agency" ? "Travel agency" : user.role === "operator" ? "Operator" : "Customer"}
            </span>
          )}
          {user.role === "customer" && (
            <Link href="/customer" className="min-h-11 content-center px-2 text-base underline">
              My desk
            </Link>
          )}
          {(user.role === "customer" || user.role === "agency") && (
            <Link href="/customer/tickets" className="min-h-11 content-center px-2 text-base underline">
              My requests
            </Link>
          )}
          <form action="/auth/sign-out" method="post">
            <button type="submit" className="min-h-11 rounded-md border-2 border-fg px-4 text-base hover:bg-mist">
              Sign out
            </button>
          </form>
        </>
      ) : (
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-md border-2 border-fg px-4 text-base hover:bg-mist"
        >
          Sign in
        </Link>
      )}
    </div>
  );
}
