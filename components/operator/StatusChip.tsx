import type { TicketStatus } from "@/lib/tools/store";

/** Status in colour, icon and words, never colour alone. */
const STYLE: Record<TicketStatus, { cls: string; icon: string }> = {
  ai_resolved: { cls: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: "✓" },
  pending_operator: { cls: "bg-amber-50 text-amber-700 border-amber-200", icon: "⏳" },
  needs_human: { cls: "bg-rose-soft text-red border-rose-border", icon: "!" },
  closed: { cls: "bg-mist text-slate border-border", icon: "✓" },
};

export function StatusChip({ status, label }: { status: TicketStatus; label: string }) {
  const s = STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-sm font-semibold ${s.cls}`}>
      <span aria-hidden="true">{s.icon}</span>
      {label}
    </span>
  );
}
