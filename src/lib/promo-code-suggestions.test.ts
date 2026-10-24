import { describe, expect, it } from "vitest";
import { matchingPromoCodes } from "./promo-code-suggestions";

describe("POS promo-code suggestions", () => {
  const codes = [
    { code: "SAVE10", is_active: true },
    { code: "SAVE500", is_active: true },
    { code: "SALE20", is_active: true },
    { code: "SAVEOLD", is_active: false },
    { code: "SAVEUNKNOWN", is_active: null },
    { code: "XSAVE", is_active: true },
    { code: "SALEZYDEFAULT", is_active: true },
  ];
  it("waits for two characters", () => {
    expect(matchingPromoCodes(codes, "S")).toEqual([]);
    expect(matchingPromoCodes(codes, "")).toEqual([]);
  });
  it("matches the starting letters case-insensitively", () => {
    expect(matchingPromoCodes(codes, " sa ").map(c => c.code)).toEqual(["SALE20", "SAVE10", "SAVE500"]);
  });
  it("excludes inactive and unknown-status codes", () => {
    expect(matchingPromoCodes(codes, "SAVE").map(c => c.code)).toEqual(["SAVE10", "SAVE500"]);
  });
  it("does not limit the number of active matches", () => {
    const all = Array.from({ length: 12 }, (_, i) => ({ code: `SA${i}`, is_active: true }));
    expect(matchingPromoCodes(all, "SA")).toHaveLength(12);
  });
  it("excludes the reserved automatic promotion", () => {
    expect(matchingPromoCodes(codes, "SALEZY")).toEqual([]);
  });
});