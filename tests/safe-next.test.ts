import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/operator")).toBe("/operator");
    expect(safeNext("/chat?operator=op_ganga")).toBe("/chat?operator=op_ganga");
  });

  it("blocks other sites and odd values", () => {
    for (const v of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/a\nb"]) {
      expect(safeNext(v)).toBe("/chat");
    }
  });

  it("uses the fallback when empty", () => {
    expect(safeNext(null, "/operator")).toBe("/operator");
  });
});
