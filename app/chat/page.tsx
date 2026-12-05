import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { Chat } from "@/components/chat/Chat";
import type { Lang } from "@/lib/ai/schema";
import { currentCustomerId } from "@/lib/chat/customer";
import { activityById, seedData } from "@/lib/data/seed";
import { welcomeBack } from "@/lib/i18n";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Customer chat — OkGhumo AI Desk" };

const operators = seedData.operators.map((o) => ({ id: o.id, name: o.name, location: o.location }));
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function ChatLoader({ searchParams }: { searchParams: PageProps<"/chat">["searchParams"] }) {
  await connection();
  const params = await searchParams;
  const op = one(params.operator);
  const initialOperator = operators.some((o) => o.id === op) ? op! : null;

  let greeting: string | null = null;
  if (initialOperator) {
    try {
      const customerId = await currentCustomerId(false);
      if (customerId) {
        const { data } = await createAdminClient().from("customer_memory").select("data").eq("customer_id", customerId).eq("operator_id", initialOperator).maybeSingle();
        const m = (data?.data ?? null) as Record<string, unknown> | null;
        if (m) {
          const lang: Lang = m.language === "hi" || m.language === "hinglish" ? m.language : "en";
          greeting = welcomeBack(lang, {
            activity: typeof m.activity_id === "string" ? (activityById(m.activity_id)?.name ?? null) : null,
            date: typeof m.date === "string" ? m.date : null,
            people: typeof m.group_size === "number" ? m.group_size : null,
          });
        }
      }
    } catch {
      greeting = null; // Supabase not configured: start fresh
    }
  }
  return <Chat operators={operators} initialOperator={initialOperator} welcomeBack={greeting} />;
}

export default function ChatPage({ searchParams }: PageProps<"/chat">) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 text-fg">
        <Suspense fallback={<p className="text-xl">Loading…</p>}>
          <ChatLoader searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
