import { describe, expect, it } from "vitest";
import { CUSTOMER_TEMPLATE, customerEntrySchema, validateCustomerRows } from "./customer-import";

describe("customer entry", () => {
  it("requires only a name and phone", () => {
    expect(customerEntrySchema.parse({ name: " Rice Buyer ", phone: "9876543210" })).toEqual({ name: "Rice Buyer", phone: "9876543210" });
    expect(customerEntrySchema.safeParse({ name: "", phone: "9876543210" }).success).toBe(false);
  });
  it("normalizes Indian country codes without losing leading zeroes", () => {
    expect(customerEntrySchema.parse({ name: "Buyer", phone: "+91 0987654321" }).phone).toBe("0987654321");
  });
  it("rejects invalid and oversized phones", () => {
    for (const phone of ["123", "abc9876543210", "9876543210123"]) expect(customerEntrySchema.safeParse({ name: "Buyer", phone }).success).toBe(false);
  });
  it("template contains only the two required columns", () => {
    expect(CUSTOMER_TEMPLATE.replace(/^\uFEFF/, "").trim().split(",")).toEqual(["Customer Name", "Phone Number"]);
    expect(() => validateCustomerRows([["Customer Name", "Phone Number", "Dues"]])).toThrow();
  });
  it("skips existing and in-file duplicate numbers without overwriting names", () => {
    const result = validateCustomerRows([["Customer Name", "Phone Number"], ["Existing", "+91 9876543210"], ["New", "9876543211"], ["Duplicate", "9876543211"]], ["9876543210"]);
    expect(result.entries).toEqual([{ name: "New", phone: "9876543211" }]);
    expect(result.skipped).toBe(2);
  });
  it("reports invalid row numbers and ignores blank rows", () => {
    const result = validateCustomerRows([["Customer Name", "Phone Number"], ["", ""], ["Buyer", "123"]]);
    expect(result.entries).toEqual([]);
    expect(result.errors).toEqual(["Row 3: Enter a 10-digit phone number."]);
  });
  it("accepts reversed column order", () => {
    expect(validateCustomerRows([["Phone Number", "Customer Name"], ["9876543210", "Buyer"]]).entries).toEqual([{ name: "Buyer", phone: "9876543210" }]);
  });
  it("limits bulk uploads to 1000 customers", () => {
    expect(() => validateCustomerRows([["Customer Name", "Phone Number"], ...Array.from({ length: 1001 }, () => ["Buyer", "9876543210"])] )).toThrow("1,000");
  });
});