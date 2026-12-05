import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { currentCustomerId } from "@/lib/chat/customer";
import { activityById, seedData } from "@/lib/data/seed";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "My requests — OkGhumo AI Desk" };

/** Plain statuses from the brief (section 9). */
const STATUS: Record<string, { text: string; icon: string; cls: string }> = {
  ai_resolved: { text: "Done by AI", icon: "✓", cls: "border-[#0aac23] text-[#0b5c18]" },
  pending_operator: { text: "Waiting for operator", icon: "⏳", cls: "border-[#fbb315] text-[#6b4a00]" },
  needs_human: { text: "Operator will call you", icon: "📞", cls: "border-[#dc3c3d] text-[#8a1c1c]" },
  closed: { text: "Done", icon: "✓", cls: "border-fg/40 text-fg" },
};

async function Requests() {
  await connection();
  const customerId = await currentCustomerId(false).catch(() => null);
  // Scoped by the customer's own id (signed-in profile or signed guest cookie).
  const { data } = customerId
    ? await createAdminClient().from("tickets").select("id, operator_id, activity_id, type, status, created_at").eq("customer_id", customerId).order("created_at", { ascending: false }).limit(50)
    : { data: [] };
  const tickets = data ?? [];

  if (!tickets.length) {
    return (
      <p className="text-xl">
        No requests yet.{" "}
        <Link href="/chat" className="underline">
          Start a chat
        </Link>
      </p>
    );
  }
  return (
    <ul className="grid gap-4">
      {tickets.map((t) => {
        const s = STATUS[t.status] ?? STATUS.closed;
        return (
          <li key={t.id} className="rounded-xl border-2 border-fg bg-white p-5">
            <span className={`inline-flex items-center gap-2 rounded-full border-2 px-3 py-1 text-lg font-semibold ${s.cls}`}>
              <span aria-hidden="true">{s.icon}</span>
              {s.text}
            </span>
            <p className="mt-2 text-xl">
              {(t.activity_id && activityById(t.activity_id)?.name) || "General question"} · {seedData.operators.find((o) => o.id === t.operator_id)?.name}
            </p>
            <p className="text-base text-fg/70">{new Date(t.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</p>
          </li>
        );
      })}
    </ul>
  );
}

export default function CustomerTicketsPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto grid max-w-3xl gap-6 px-4 py-8 text-fg">
        <h1 className="font-display text-4xl">My requests</h1>
        <p className="rounded-md bg-mist px-4 py-3 text-lg">This is a demo with sample data. No real payments.</p>
        <Suspense fallback={<p className="text-xl">Loading…</p>}>
          <Requests />
        </Suspense>
      </main>
    </>
  );
}
