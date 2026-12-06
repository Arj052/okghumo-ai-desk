import { describe, expect, it } from "vitest";
import { alsoMentioned } from "@/lib/ai/plan";
import { mentionedActivities } from "@/lib/ai/route";
import { activities, activityById } from "@/lib/data/seed";

const ids = (a: { id: string }[]) => a.map((x) => x.id);

describe("alsoMentioned", () => {
  it("finds the other named activities, not the main one", () => {
    expect(ids(alsoMentioned("price of river rafting for 4 and can Rohan do the bungee?", activities, activityById("bungee_rishikesh")!))).toEqual(["rafting_9km"]);
  });
  it("does not match generic words or partial words", () => {
    expect(alsoMentioned("we love the river and jump around", activities, activityById("bungee_rishikesh")!)).toEqual([]);
  });
  it("names activities across regions, in order", () => {
    expect(ids(mentionedActivities("rafting in Rishikesh, paragliding in Bir, scuba in Andaman and a camel safari", activities))).toEqual(["rafting_9km", "paragliding_bir", "scuba_andaman", "camel_safari"]);
  });
  it("reads Hindi and keeps bamboo rafting apart", () => {
    expect(ids(mentionedActivities("मुझे पैराग्लाइडिंग करनी है बीर में", activities))).toEqual(["paragliding_bir"]);
    expect(ids(mentionedActivities("bamboo rafting in Periyar", activities))).toEqual(["bamboo_rafting"]);
  });
});
