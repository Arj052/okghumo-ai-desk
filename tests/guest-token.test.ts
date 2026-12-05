import { describe, expect, it } from "vitest";
import { guestSigningKey, newGuestToken, signGuestToken, verifyGuestCookie } from "@/lib/guest-token";

const key = guestSigningKey("test-secret");

describe("guest cookie", () => {
  it("round-trips a signed token", () => {
    const token = newGuestToken();
    expect(verifyGuestCookie(signGuestToken(token, key), key)).toBe(token);
  });

  it("rejects a tampered token or signature", () => {
    const token = newGuestToken();
    const cookie = signGuestToken(token, key);
    const other = newGuestToken();
    expect(verifyGuestCookie(`${other}${cookie.slice(token.length)}`, key)).toBeNull();
    expect(verifyGuestCookie(`${cookie.slice(0, -2)}xx`, key)).toBeNull();
  });

  it("rejects a cookie signed with another key", () => {
    const token = newGuestToken();
    expect(verifyGuestCookie(signGuestToken(token, guestSigningKey("other")), key)).toBeNull();
  });

  it("rejects missing and malformed values", () => {
    for (const v of [undefined, null, "", "abc", ".sig", "g_short.sig", "x".repeat(500)]) {
      expect(verifyGuestCookie(v, key)).toBeNull();
    }
  });

  it("never uses the server secret itself as the key", () => {
    expect(key.equals(Buffer.from("test-secret"))).toBe(false);
  });
});
