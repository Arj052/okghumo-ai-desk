import { describe, expect, it } from "vitest";
import { factualReply } from "@/lib/ai/factualReply";

describe("factual fallback (price and eligibility without the composer)", () => {
  it("states the computed total and that the operator double-checks", () => {
    const r = factualReply({ activity: { name: "River Rafting" }, quote: { total_inr: 4800 } }, "en");
    expect(r).toBe("River Rafting comes to Rs 4,800 in total. The operator will double-check this.");
  });
  it("gives the exact rule for a person who is not eligible, plus alternatives, and no price", () => {
    const r = factualReply(
      {
        activity: { name: "Bungee" },
        quote: { total_inr: 3500 },
        eligibility: [{ person: "Person 1", result: "not_eligible", reasons: [{ message: "Minimum age is 12; this person is 10." }] }],
        alternatives_for_people_who_cannot_join: [{ name: "Zipline" }],
      },
      "en",
    )!;
    expect(r).toContain("Person 1: Minimum age is 12; this person is 10.");
    expect(r).toContain("Zipline");
    expect(r).not.toContain("3,500");
  });
  it("never claims a booking; a hold is only requested", () => {
    const r = factualReply({ activity: { name: "Rafting" }, quote: { total_inr: 1000 }, hold: { requested: true } }, "hinglish")!;
    expect(r).toMatch(/request/i);
    expect(r).not.toMatch(/\b(booked|confirmed|reserved)\b/i);
  });
  it("returns null when there is no price or eligibility fact", () => {
    expect(factualReply({ activity: { name: "Rafting" }, weather_policy: "x" }, "en")).toBeNull();
  });
});

import { messageLang } from "@/lib/ai/pipeline";
describe("reply language follows the current message", () => {
  it("English stays English, Hinglish and Hindi are detected", () => {
    expect(messageLang("how much is zipline for 2")).toBe("en");
    expect(messageLang("kal rafting ke liye 4 log, kitna hoga?")).toBe("hinglish");
    expect(messageLang("कल राफ्टिंग")).toBe("hi");
  });
});
