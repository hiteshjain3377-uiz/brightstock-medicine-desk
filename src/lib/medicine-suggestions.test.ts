import { describe, expect, it } from "vitest";
import { matchMedicineNames, previousMedicineDetails } from "./medicine-suggestions";

describe("shared medicine suggestions", () => {
  it("matches typed prefixes case-insensitively and removes duplicate names", () => {
    expect(matchMedicineNames(["A 13 Cream", "a 1 5mg tablet", "A 13 Cream", "Zinc"], " a 1 ")).toEqual(["A 13 Cream", "a 1 5mg tablet"]);
    expect(matchMedicineNames(["A 13 Cream"], "Cream")).toEqual([]);
  });
  it("keeps free entry available when no sheet names match", () => {
    expect(matchMedicineNames(["A 13 Cream"], "Custom Medicine")).toEqual([]);
  });
  it("copies previous stable fields but not stock, MFG, expiry or batch", () => {
    const result = previousMedicineDetails({ category_id: "tablet", manufacturer: "Manufacturer A", rack_location: "A-12", price: 45, gst_rate: 12, stock: 100, manufacture_date: "2026-01-01", expiry_date: "2028-01-01", batch_number: "OLD" });
    expect(result).toMatchObject({ category_id: "tablet", manufacturer: "Manufacturer A", rack_location: "A-12", price: "45", gst_rate: "12" });
    for (const field of ["stock", "manufacture_date", "expiry_date", "batch_number"]) expect(result).not.toHaveProperty(field);
  });
});