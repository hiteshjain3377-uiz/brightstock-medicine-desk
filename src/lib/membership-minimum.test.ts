import { describe, expect, it } from "vitest";
import { meetsMembershipMinimum, membershipMinimumError } from "./membership-minimum";

describe("optional per-plan membership minimum", () => {
  it("keeps discounts available at any value when unset", () => {
    expect(meetsMembershipMinimum(1, null)).toBe(true);
    expect(meetsMembershipMinimum(0, undefined)).toBe(true);
    expect(meetsMembershipMinimum(1, 0)).toBe(true);
  });
  it("requires the configured minimum, including the exact boundary", () => {
    expect(meetsMembershipMinimum(298.99, 299)).toBe(false);
    expect(meetsMembershipMinimum(299, 299)).toBe(true);
    expect(meetsMembershipMinimum(300, 299)).toBe(true);
  });
  it("uses each membership's own minimum independently", () => {
    const plans = { bronze: null, silver: 299, gold: 500 };
    expect(meetsMembershipMinimum(300, plans.bronze)).toBe(true);
    expect(meetsMembershipMinimum(300, plans.silver)).toBe(true);
    expect(meetsMembershipMinimum(300, plans.gold)).toBe(false);
  });
  it("accepts blank or non-negative amounts and rejects invalid amounts", () => {
    expect(membershipMinimumError("")).toBeNull();
    expect(membershipMinimumError("299.50")).toBeNull();
    expect(membershipMinimumError("-1")).not.toBeNull();
    expect(membershipMinimumError("invalid")).not.toBeNull();
    expect(membershipMinimumError("Infinity")).not.toBeNull();
  });
});