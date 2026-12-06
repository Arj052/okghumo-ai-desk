import { describe, expect, it } from "vitest";
import { splitForSpeech } from "@/lib/voice/player";

describe("splitForSpeech", () => {
  it("keeps a short reply whole", () => expect(splitForSpeech("Rafting is Rs 800 per person.")).toEqual(["Rafting is Rs 800 per person.", ""]));
  it("splits a long reply after the first sentence", () => {
    const [a, b] = splitForSpeech("River Rafting costs Rs 800 per person. Slots are 7 am and 9 am. The operator will confirm your seat request soon.");
    expect(a).toBe("River Rafting costs Rs 800 per person.");
    expect(b).toMatch(/^Slots/);
  });
  it("splits Hindi at the danda", () => expect(splitForSpeech("बीर-बिलिंग में पैराग्लाइडिंग 3000 रुपये प्रति व्यक्ति है। वजन की सीमा 30 से 110 किलो है। ऑपरेटर आपकी सीट कन्फर्म करेगा।")[1]).toMatch(/^वजन/));
});
