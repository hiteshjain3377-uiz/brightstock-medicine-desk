import { describe, expect, it } from "vitest";
import { canSelectSignupAddons } from "./subscription-plans";

describe("Signup add-on eligibility", () => {
  it("disallows every Starter duration", () => {
    for (const id of ["starter_3", "starter_6", "starter_12"]) {
      expect(canSelectSignupAddons(id)).toBe(false);
    }
  });
  it("disallows the separate Starter free-trial option", () => {
    expect(canSelectSignupAddons("starter_3_trial")).toBe(false);
  });
  it("keeps Local plans ineligible", () => {
    for (const id of ["local_3", "local_6", "local_12"]) {
      expect(canSelectSignupAddons(id)).toBe(false);
    }
  });
  it("keeps all Pro durations eligible", () => {
    for (const id of ["pro_3", "pro_6", "pro_12"]) {
      expect(canSelectSignupAddons(id)).toBe(true);
    }
  });
  it("fails closed without a recognized selection", () => {
    for (const id of [null, undefined, "", "unknown", "pro_trial"]) {
      expect(canSelectSignupAddons(id)).toBe(false);
    }
  });
});