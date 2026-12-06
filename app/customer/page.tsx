import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { CustomerHome } from "@/components/customer/CustomerHome";
import { getCurrentUser } from "@/lib/auth";
import { loadDeskData } from "@/lib/desk";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--f-display", display: "swap" });
const text = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-text", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400"], variable: "--f-mono", display: "swap" });

export const metadata: Metadata = {
  title: "OkGhumo — Adventures, checked and approved",
  description: "Rafting, bungee, paragliding and desert nights across four regions. Real prices, rules and free slots; every booking approved by the operator.",
};

async function Home() {
  await connection();
  const [user, data] = await Promise.all([getCurrentUser().catch(() => null), loadDeskData(30)]);
  return <CustomerHome name={user?.displayName?.replace(/\s*\([^)]*\)/g, "") ?? null} operators={data.operators} activities={data.activities} requests={data.requests} departures={data.departures} />;
}

export default function CustomerPage() {
  return (
    <div className={`${display.variable} ${text.variable} ${mono.variable}`}>
      <AppHeader />
      <Suspense fallback={<p className="mx-auto max-w-7xl px-5 py-10 text-lg">Loading adventures…</p>}>
        <Home />
      </Suspense>
    </div>
  );
}
