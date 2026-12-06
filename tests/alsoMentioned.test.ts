import { describe, expect, it } from "vitest";
import { alsoMentioned } from "@/lib/ai/plan";
import type { Activity } from "@/lib/tools/types";

const act = (id: string, name: string, op = "op_a") => ({ id, name, operator_id: op }) as Activity;
const all = [act("raft", "River Rafting (9 km)"), act("bungee", "Bungee Jump (83 m)"), act("cliff", "Cliff Jumping"), act("other", "Rafting Deluxe", "op_b")];

describe("alsoMentioned", () => {
  it("finds the operator's other named activities, not the main one or other operators", () => {
    expect(alsoMentioned("price of river rafting for 4 and can Rohan do the bungee?", all, all[1]).map((a) => a.id)).toEqual(["raft"]);
  });
  it("does not match generic words or partial words", () => {
    expect(alsoMentioned("we love the river and jump around", all, all[1])).toEqual([]);
  });
});
