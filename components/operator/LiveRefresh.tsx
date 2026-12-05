"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Supabase Realtime: any change to this operator's tickets, events, slots or holds refreshes the
 * server-rendered dashboard. RLS limits what this subscriber receives.
 */
export function LiveRefresh({ operatorId, labels }: { operatorId: string; labels: { live: string; connecting: string; lastUpdated: string } }) {
  const router = useRouter();
  const [live, setLive] = useState(false);
  const [updated, setUpdated] = useState(() => new Date());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        router.refresh();
        setUpdated(new Date());
      }, 400);
    };
    const channel = supabase
      .channel(`operator-${operatorId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tickets", filter: `operator_id=eq.${operatorId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "slots", filter: `operator_id=eq.${operatorId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "ticket_events" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "slot_holds" }, refresh)
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [operatorId, router]);

  return (
    <div className="flex items-center gap-3 text-base" aria-live="polite">
      <span className={`inline-flex items-center gap-2 rounded-full border-2 px-3 py-1 font-semibold ${live ? "border-[#0aac23] text-[#0b5c18]" : "border-fg/40 text-fg/70"}`}>
        <span className={`h-2.5 w-2.5 rounded-full ${live ? "animate-pulse bg-[#0aac23]" : "bg-fg/40"}`} aria-hidden="true" />
        {live ? labels.live : labels.connecting}
      </span>
      <span className="text-fg/70">
        {labels.lastUpdated}: {updated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}
      </span>
    </div>
  );
}
