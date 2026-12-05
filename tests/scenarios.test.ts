import { describe, expect, it } from "vitest";
import { scenarios } from "@/lib/data/seed";
import { EXTRACTIONS, PRIOR_MEMORY } from "./fixtures/extractions";
import { MockModel, newConversation, operatorFor, turn } from "./helpers/pipeline";

/**
 * All 56 scenarios through the full pipeline with a mocked LLM (brief section 10).
 * `npm run test:scenarios` prints pass or fail for each one.
 */

const NO_COMPOSER = new Set(["s51", "s52", "s53", "s54"]);

describe("scenarios (mocked LLM)", () => {
  it("has an extraction fixture for every scenario", () => {
    expect(scenarios).toHaveLength(56);
    for (const s of scenarios) expect(EXTRACTIONS[s.id], s.id).toBeDefined();
  });

  for (const s of scenarios) {
    it(`${s.id}: ${s.customer_says}`, async () => {
      const store = newConversation(operatorFor(s.activity_id ?? EXTRACTIONS[s.id].activity_id), { memory: PRIOR_MEMORY[s.id] });
      const model = new MockModel({ extraction: EXTRACTIONS[s.id] });
      const r = await turn(store, model, s.customer_says);

      if (s.expect_ticket) {
        expect(r.ticket, "a ticket").not.toBeNull();
        expect({ type: r.ticket!.type, status: r.ticket!.status }).toEqual(s.expect_ticket);
      } else {
        // Q22: null means nothing for the operator to do; an ai_resolved ticket is allowed.
        expect(r.ticket === null || r.ticket.status === "ai_resolved", `ticket ${r.ticket?.type}/${r.ticket?.status}`).toBe(true);
      }

      if (NO_COMPOSER.has(s.id)) {
        expect(model.composeCalls).toBe(0);
        expect(r.ticket).toBeNull();
        expect(store.tickets).toHaveLength(0);
      }
      // Never "booked" without a confirmed hold.
      expect(r.reply).not.toMatch(/you are booked|you're booked/i);
    });
  }
});
