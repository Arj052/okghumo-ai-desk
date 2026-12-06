import { describe, expect, it } from "vitest";
import { parseCommand } from "@/lib/dashboard/assistant";

const refs = new Map([["T1", { id: "a", label: "Riya · Rafting" }], ["T2", { id: "b", label: "Dev · Bungee" }]]);

describe("parseCommand", () => {
  it("keeps only known refs and allowed actions, once each", () => {
    const raw = '```json\n{"reply":"Lined up.","actions":[{"ref":"t1","action":"approve"},{"ref":"T2","action":"decline"},{"ref":"T9","action":"approve"},{"ref":"T1","action":"delete"},{"ref":"T1","action":"approve"}]}\n```';
    const out = parseCommand(raw, refs);
    expect(out.reply).toBe("Lined up.");
    expect(out.actions).toEqual([
      { ticket_id: "a", action: "approve", label: "Riya · Rafting" },
      { ticket_id: "b", action: "decline", label: "Dev · Bungee" },
    ]);
  });
  it("falls back to plain text with no actions on bad JSON", () => {
    expect(parseCommand("Sure {oops", refs)).toEqual({ reply: "Sure {oops", actions: [] });
  });
});
