import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { Dashboard } from "@/components/operator/Dashboard";

export const metadata: Metadata = { title: "Operator dashboard — OkGhumo AI Desk" };

export default function OperatorPage({ searchParams }: PageProps<"/operator">) {
  return (
    <>
      <AppHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-4 py-8 text-xl">Loading your desk…</p>}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </>
  );
}
