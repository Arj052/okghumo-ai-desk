import { describe, expect, it } from "vitest";
import { assistantFacts, briefing } from "@/lib/dashboard/assistant";
import type { Dashboard } from "@/lib/dashboard/data";

const d = {
  operatorName: "Ganga Rapids", today: "2026-12-05", since: "06:00",
  tickets: [{ type: "safety", status: "needs_human", customer_name: "Asha", activity_name: "Bungee", summary: "Pregnant, asks about bungee", due_note: null }],
  counts: { total: 9, ai: 6, waiting: 2, now: 1, money: 4800 },
  charts: { byType: [], byHour: [], who: [], topActivities: [] },
  slots: [{ id: "s1", activity_name: "Rafting", time: "07:00", seats_left: 5, capacity: 12, status: "open", reason: null, guests_to_move: 0 }],
  promises: [], redirected: 0, customer: null,
} as unknown as Dashboard;

describe("operator assistant", () => {
  it("briefs from code-computed numbers in both languages", () => {
    expect(briefing(d, "en")).toContain("1 slot with 5 seats free");
    expect(briefing(d, "en")).toContain("safety flag");
    expect(briefing(d, "hi")).toContain("5 सीटें");
  });
  it("facts include open tickets and slots only", () => {
    const f = assistantFacts(d);
    expect(f.open_tickets).toHaveLength(1);
    expect(f.slots[0].seats_left).toBe(5);
  });
});
