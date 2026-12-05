import type { TicketStatus } from "@/lib/tools/store";

/** Status in colour, icon and words, never colour alone (brief section 8). */
const STYLE: Record<TicketStatus, { cls: string; icon: string }> = {
  ai_resolved: { cls: "bg-[#e6f6e9] text-[#0b5c18] border-[#0aac23]", icon: "✓" },
  pending_operator: { cls: "bg-[#fff4d6] text-[#6b4a00] border-[#fbb315]", icon: "⏳" },
  needs_human: { cls: "bg-[#fde8e8] text-[#8a1c1c] border-[#dc3c3d]", icon: "!" },
  closed: { cls: "bg-white text-fg border-fg/40", icon: "✓" },
};

export function StatusChip({ status, label }: { status: TicketStatus; label: string }) {
  const s = STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-base font-semibold ${s.cls}`}>
      <span aria-hidden="true">{s.icon}</span>
      {label}
    </span>
  );
}
