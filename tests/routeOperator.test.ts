import { describe, expect, it } from "vitest";
import { routeOperator } from "@/lib/ai/route";
import { activities } from "@/lib/data/seed";

describe("routeOperator", () => {
  it.each([
    ["I want to go scuba diving in Goa", "op_coast"],
    ["camel safari in jaipur for 3", "op_thar"],
    ["paragliding in bir next week", "op_himalaya"],
    ["Bhai rafting ka price kya hai", "op_ganga"],
    ["surfing lessons in kerala?", "op_coast"],
  ])("%s -> %s", (text, op) => {
    expect(routeOperator(text, "op_ganga", activities)).toBe(op);
  });
  it("stays on the current operator for follow-ups with no place or activity", () => {
    expect(routeOperator("ok book it for 2 people", "op_thar", activities)).toBe("op_thar");
  });
});
