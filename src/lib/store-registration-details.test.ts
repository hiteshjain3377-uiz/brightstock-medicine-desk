import { describe, expect, it } from "vitest";
import { normalizeCountryStates, storeRegistrationDetails } from "./store-registration-details";

describe("store registration details", () => {
  it("offers every configured state without blank or duplicate entries", () => {
    expect(normalizeCountryStates(["West Bengal", " Bihar ", "bihar", "", "Maharashtra"])).toEqual(["Bihar", "Maharashtra", "West Bengal"]);
  });
  it("keeps each country's options separate", () => {
    expect(normalizeCountryStates(["West Bengal"])).not.toContain("California");
    expect(normalizeCountryStates(undefined)).toEqual([]);
  });
  it("stores the signup GST and state in the existing store detail fields", () => {
    expect(storeRegistrationDetails(" 27abcde1234f1z5 ", " West Bengal ")).toEqual({ gst_number: "27ABCDE1234F1Z5", address_state: "West Bengal" });
  });
  it("preserves optional blank details for older registrations", () => {
    expect(storeRegistrationDetails(undefined, "")).toEqual({ gst_number: null, address_state: null });
  });
});