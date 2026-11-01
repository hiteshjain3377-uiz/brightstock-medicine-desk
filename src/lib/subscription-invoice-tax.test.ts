import { describe, expect, it } from "vitest";
import { subscriptionInvoiceTax } from "./subscription-invoice-tax";

const defaults = { country: "India", fallbackTaxType: "cgst_sgst" as const, fallbackGstPercent: 18 };

describe("software subscription invoice state-based GST", () => {
  it("uses CGST and SGST at 9% each within West Bengal", () => {
    const tax = subscriptionInvoiceTax({ ...defaults, state: "West Bengal", fallbackTaxType: "igst" });
    expect(tax.taxType).toBe("cgst_sgst");
    expect(tax.gstPercent / 2).toBe(9);
    expect(1999 * (tax.gstPercent / 2) / 100).toBeCloseTo(179.91);
  });

  it("uses only IGST at 18% outside West Bengal, even with an old split snapshot", () => {
    const tax = subscriptionInvoiceTax({ ...defaults, state: "Orissa", fallbackGstPercent: 12 });
    expect(tax).toEqual({ taxType: "igst", gstPercent: 18 });
    expect(1999 * tax.gstPercent / 100).toBeCloseTo(359.82);
  });

  it("recognizes normalized West Bengal state selections", () => {
    for (const state of [" WEST   BENGAL ", "wb", "19"]) {
      expect(subscriptionInvoiceTax({ ...defaults, state }).taxType).toBe("cgst_sgst");
    }
  });

  it("preserves existing rules when no state was saved", () => {
    expect(subscriptionInvoiceTax({ ...defaults, state: "", fallbackTaxType: "none", fallbackGstPercent: 0 }))
      .toEqual({ taxType: "none", gstPercent: 0 });
  });

  it("does not change tax treatment for non-Indian stores", () => {
    expect(subscriptionInvoiceTax({ ...defaults, state: "California", country: "United States", fallbackTaxType: "none", fallbackGstPercent: 0 }))
      .toEqual({ taxType: "none", gstPercent: 0 });
  });
});