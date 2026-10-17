import { describe, expect, it } from "vitest";
import { normalizeCustomerGst, customerGstSchema, getCustomerGstError, GSTIN_ERROR } from "./customer-gst";

describe("optional customer GST", () => {
  it("allows an order without customer GST", () => {
    expect(normalizeCustomerGst("  ")).toBeNull();
    expect(normalizeCustomerGst(undefined)).toBeNull();
  });
  it("preserves registration numbers independently of customer name", () => {
    expect(normalizeCustomerGst(" 27aapfu0939f1zv ")).toBe("27AAPFU0939F1ZV");
  });
  it("accepts empty GSTIN because customer GST is optional", () => {
    expect(customerGstSchema.parse("  ")).toBe("");
  });
  it("accepts a correctly structured GSTIN and normalizes lowercase", () => {
    expect(customerGstSchema.parse("27aapfu0939f1zv")).toBe("27AAPFU0939F1ZV");
  });
  it.each(["123", "27AAPFU0939F1Z", "27AAPFU0939F1ZVX", "27AAPFU0939F0ZV", "27AAPFU0939F1AV", "27AAPFU0939F1Z<", "27AAPFUA939F1ZV"])("rejects malformed GSTIN %s", value => {
    expect(getCustomerGstError(value)).toBe(GSTIN_ERROR);
  });
});