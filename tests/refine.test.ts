import { describe, expect, it } from "vitest";
import { slotTime } from "@/lib/ai/plan";
import { parseExtraction } from "@/lib/ai/schema";
import { validateReply } from "@/lib/ai/validator";
import { EXTRACTIONS } from "./fixtures/extractions";

const v = (reply: string, facts: unknown, lang?: "en" | "hi" | "hinglish") => validateReply({ reply, facts, customerText: "", hasConfirmedHold: false, lang });

describe("validator refinements", () => {
  it("allows counts, simple totals and unit changes", () => {
    expect(v("4 slots are open.", { slots: ["07:00", "09:00", "11:00", "13:00"] }).ok).toBe(true);
    expect(v("Rs 900 per camel, 2 camels is Rs 1800.", { price_inr: 900, camels: 2 }).ok).toBe(true);
    expect(v("It lasts 20 hours.", { duration_min: 1200 }).ok).toBe(true);
    expect(v("It is Rs 4321.", { price_inr: 900 }).ok).toBe(false);
  });
  it("blocks internal words, invented ineligibility and script drift", () => {
    expect(v("I made a needs_human ticket.", {}).ok).toBe(false);
    expect(v("Your mother can't join.", { eligibility: [{ result: "eligible" }] }).ok).toBe(false);
    expect(v("Your son can't join.", { eligibility: [{ result: "not_eligible" }] }).ok).toBe(true);
    expect(v("Slots open hain, weight 40 kg के बीच है", { w: 40 }, "hinglish").ok).toBe(false);
  });
});

describe("forgiving parsing and clock times", () => {
  it("drops a guessed number sent as text instead of failing", () => {
    const raw = { ...EXTRACTIONS.s01, group: [{ label: "Aman", weight_kg: "15" }], combo_activity_ids: undefined };
    expect(parseExtraction(raw)?.group[0].weight_kg).toBeNull();
  });
  it("reads clock times", () => {
    expect(slotTime("10 am")).toBe("10:00");
    expect(slotTime("3pm")).toBe("15:00");
    expect(slotTime("3")).toBe("15:00");
    expect(slotTime("15:30")).toBe("15:30");
  });
});
