import { describe, expect, it } from "vitest";
import { billGstPricing, resolveBillGstMode } from "./pos-bill-gst";

describe("per-bill GST treatment", () => {
  it("starts inclusive when the Settings module is on", () => {
    expect(resolveBillGstMode(true, null)).toBe(true);
  });
  it("starts exclusive when the Settings module is off", () => {
    expect(resolveBillGstMode(false, null)).toBe(false);
  });
  it("allows either bill override without changing the default", () => {
    expect(resolveBillGstMode(true, false)).toBe(false);
    expect(resolveBillGstMode(false, true)).toBe(true);
    expect(resolveBillGstMode(true, null)).toBe(true);
    expect(resolveBillGstMode(false, null)).toBe(false);
  });
  it("includes 18 GST within an inclusive 118 bill", () => {
    expect(billGstPricing(118, 18, true)).toEqual({ gstPercent: 18, gstAmount: 18, netTaxable: 100, total: 118 });
  });
  it("adds 18 GST to an exclusive 100 bill rather than removing tax", () => {
    expect(billGstPricing(100, 18, false)).toEqual({ gstPercent: 18, gstAmount: 18, netTaxable: 100, total: 118 });
  });
  it("retains legitimate zero-rated items in both modes", () => {
    expect(billGstPricing(100, 0, true).total).toBe(100);
    expect(billGstPricing(100, 0, false).gstAmount).toBe(0);
  });
});