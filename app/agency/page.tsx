import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { AgencyDesk } from "@/components/customer/AgencyDesk";
import { getCurrentUser } from "@/lib/auth";
import { loadDeskData } from "@/lib/desk";

export const metadata: Metadata = { title: "Agency desk — OkGhumo AI Desk" };

async function Desk() {
  await connection();
  const user = await getCurrentUser().catch(() => null);
  if (user?.role !== "agency") redirect("/welcome?next=/agency");
  return <AgencyDesk {...await loadDeskData(10)} />;
}

export default function AgencyPage() {
  return (
    <>
      <AppHeader />
      <Suspense fallback={<p className="mx-auto max-w-7xl px-4 py-8 text-xl">Loading your desk…</p>}>
        <Desk />
      </Suspense>
    </>
  );
}
