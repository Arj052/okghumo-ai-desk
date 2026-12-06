import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { CustomerChat } from "@/components/customer/CustomerChat";
import { getCurrentUser } from "@/lib/auth";
import { loadDeskData } from "@/lib/desk";

export const metadata: Metadata = { title: "Your adventure desk — OkGhumo AI Desk" };

async function Desk() {
  await connection();
  const [user, data] = await Promise.all([getCurrentUser().catch(() => null), loadDeskData(30)]);
  return <CustomerChat name={user?.displayName ?? null} operators={data.operators} requests={data.requests} activities={data.activities} />;
}

export default function CustomerPage() {
  return (
    <>
      <AppHeader />
      <Suspense fallback={<p className="mx-auto max-w-7xl px-4 py-8 text-xl">Opening your chat…</p>}>
        <Desk />
      </Suspense>
    </>
  );
}
