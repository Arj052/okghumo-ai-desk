import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { CustomerDesk } from "@/components/customer/CustomerDesk";
import { getCurrentUser } from "@/lib/auth";
import { loadDeskData } from "@/lib/desk";

export const metadata: Metadata = { title: "Your adventure desk — OkGhumo AI Desk" };

async function Desk() {
  await connection();
  const [user, data] = await Promise.all([getCurrentUser().catch(() => null), loadDeskData()]);
  return <CustomerDesk name={user?.displayName ?? null} {...data} />;
}

export default function CustomerPage() {
  return (
    <>
      <AppHeader />
      <Suspense fallback={<p className="mx-auto max-w-7xl px-4 py-8 text-xl">Loading your desk…</p>}>
        <Desk />
      </Suspense>
    </>
  );
}
