import { describe, expect, it } from "vitest";
import { fillStatedAges } from "@/lib/ai/plan";
import { ex } from "./fixtures/extractions";
import { MockModel, newConversation, operatorFor, turn } from "./helpers/pipeline";

const base = () => ex({ intent: "eligibility", activity_id: "rafting_9km" });

describe("fillStatedAges", () => {
  it("reads 'under 14' as 13", () => expect(fillStatedAges(base(), "my kid is under 14, can he go rafting?").group[0].age).toBe(13));
  it("reads '10 saal' in Hinglish", () => expect(fillStatedAges(base(), "Meri beti 10 saal ki hai, bungee kar sakti hai kya?").group[0].age).toBe(10));
  it("reads '12 years old'", () => expect(fillStatedAges(base(), "My son is 12 years old").group[0].age).toBe(12));
  it("reads 'my son is 13' with no unit", () => expect(fillStatedAges(base(), "my son is 13, kayaking or rafting?").group[0].age).toBe(13));
  it("attaches a stated weight to a person", () => expect(fillStatedAges(base(), "4 of us, one of us is 105 kg, is that a problem?").group.some((p) => p.weight_kg === 105)).toBe(true));
  it("ignores numbers with no child", () => expect(fillStatedAges(base(), "rafting for 4 people at 10").group).toHaveLength(0));
});

describe("under-age questions are answered without a ticket", () => {
  for (const [text, flag] of [["my kid is under 14, can he go rafting?", false], ["My son is 12 years old, can he do rafting?", true]] as const) {
    it(text, async () => {
      const store = newConversation(operatorFor("rafting_9km"));
      const model = new MockModel({ extraction: { ...base(), safety_flag: flag }, reply: "Sorry, rafting is 14+ so he can't join this one." });
      const out = await turn(store, model, text);
      expect(out.ticket).toBeNull();
      expect(out.route).not.toBe("safety");
    });
  }
});
