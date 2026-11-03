import { describe, expect, it } from "vitest";
import { posGstPricing } from "./pos-gst-pricing";

describe("POS GST Pricing switch", () => {
  it("off removes an existing 18% rate and preserves the bill price", () => {
    expect(posGstPricing(false, 3500, 18)).toEqual({ gstPercent: 0, gstAmount: 0, netTaxable: 3500, total: 3500 });
  });
  it("on extracts included GST without adding tax a second time", () => {
    expect(posGstPricing(true, 118, 18)).toEqual({ gstPercent: 18, gstAmount: 18, netTaxable: 100, total: 118 });
  });
  it("recalculates the discounted bill when turned off", () => {
    expect(posGstPricing(true, 106.2, 18).gstAmount).toBe(16.2);
    expect(posGstPricing(false, 106.2, 18)).toEqual({ gstPercent: 0, gstAmount: 0, netTaxable: 106.2, total: 106.2 });
  });
});