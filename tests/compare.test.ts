import { describe, expect, it } from "vitest";
import { compareActivities } from "@/lib/ai/compare";
import { activityById } from "@/lib/data/seed";

describe("compareActivities", () => {
  it("finds the cheaper one, the difference, the shorter one and the lower age limit", () => {
    const c = compareActivities([activityById("scuba_andaman")!, activityById("snorkelling")!]);
    expect(c.cheapest).toMatchObject({ name: activityById("snorkelling")!.name });
    expect(c.price_difference_inr).toBe(activityById("scuba_andaman")!.price_inr! - activityById("snorkelling")!.price_inr!);
    expect(c.rules_not_verified_for).toEqual([activityById("snorkelling")!.name]);
  });
  it("does not compare prices in different units", () => {
    expect(compareActivities([activityById("camel_safari")!, activityById("rafting_9km")!]).cheapest).toBeUndefined();
  });
  it("compares age limits across published rules", () => {
    expect(compareActivities([activityById("rafting_9km")!, activityById("bungee_rishikesh")!]).youngest_allowed).toMatchObject({ min_age: 12 });
  });
});
