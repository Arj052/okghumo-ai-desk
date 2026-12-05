import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { ComingSoon } from "@/components/ComingSoon";
import { operatorById } from "@/lib/landing/data";

export const metadata: Metadata = { title: "Customer chat — OkGhumo AI Desk" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Shows what the landing page's demo form sent, until the real chat is built. */
async function RequestSummary({ searchParams }: { searchParams: PageProps<"/chat">["searchParams"] }) {
  const params = await searchParams;
  const operator = operatorById(one(params.operator) ?? "");
  if (!operator) return null;
  const date = one(params.date);
  const guests = Number(one(params.guests));

  return (
    <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-fg/15 pt-6 text-sm">
      <dt className="label text-slate">Operator</dt>
      <dd>{operator.name}</dd>
      <dt className="label text-slate">When</dt>
      <dd>{date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "Any day"}</dd>
      {Number.isInteger(guests) && guests > 0 && guests <= 30 && (
        <>
          <dt className="label text-slate">Guests</dt>
          <dd>{guests}</dd>
        </>
      )}
    </dl>
  );
}

export default function ChatPage({ searchParams }: PageProps<"/chat">) {
  return (
    <>
    <AppHeader />
    <ComingSoon label="Customer chat" title="Talk to the AI" milestone="milestone 5">
      <Suspense fallback={null}>
        <RequestSummary searchParams={searchParams} />
      </Suspense>
    </ComingSoon>
    </>
  );
}
