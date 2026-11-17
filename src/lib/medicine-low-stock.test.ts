import { describe, expect, it } from "vitest";
import { canEnableMedicine, medicineStockStatus, minimumStockError } from "./medicine-low-stock";
const defaults = { quantity: 10, unit: "loose" as const };
const tablet = { stock: 30, base_unit: "Tablet", pack_unit: "Strip", units_per_pack: 10, minimum_stock: 5, minimum_stock_unit: "pack" };
describe("medicine minimum stock", () => {
  it("converts five strips of ten to fifty tablets and displays three strips", () => {
    const result = medicineStockStatus(tablet, defaults);
    expect(result.threshold).toBe(50); expect(result.state).toBe("low"); expect(result.stockLabel).toBe("3 Strips");
  });
  it("uses the global pack default only when no medicine minimum is saved", () => {
    expect(medicineStockStatus({ ...tablet, minimum_stock: null }, { quantity: 2, unit: "pack" }).threshold).toBe(20);
    expect(medicineStockStatus(tablet, { quantity: 2, unit: "pack" }).threshold).toBe(50);
  });
  it("alerts at the minimum and clears above it", () => {
    expect(medicineStockStatus({ ...tablet, stock: 50 }, defaults).state).toBe("low");
    expect(medicineStockStatus({ ...tablet, stock: 51 }, defaults).state).toBe("in");
  });
  it("converts box minima using packs per box", () => {
    expect(medicineStockStatus({ ...tablet, minimum_stock: 2, minimum_stock_unit: "box", packs_per_box: 5 }, defaults).threshold).toBe(100);
  });
  it("uses bottle units without treating them like strips", () => {
    expect(medicineStockStatus({ stock: 3, base_unit: "Bottle", units_per_pack: 1, minimum_stock: 5, minimum_stock_unit: "loose" }, defaults).threshold).toBe(5);
  });
  it("keeps zero minimum independent and out-of-stock separate", () => {
    expect(medicineStockStatus({ ...tablet, minimum_stock: 0 }, defaults).state).toBe("in");
    expect(medicineStockStatus({ ...tablet, stock: 0 }, defaults).state).toBe("out");
  });
  it("excludes expired and quarantined batches from sellable stock", () => {
    const result = medicineStockStatus({ ...tablet, stock: 130, medicine_batches: [
      { id: "old", qty: 100, expiry_date: "2000-01-01" },
      { id: "q", qty: 20, expiry_date: "2099-01-01", quarantined: true },
      { id: "good", qty: 10, expiry_date: "2099-01-01" },
    ] }, defaults);
    expect(result.stock).toBe(10); expect(result.state).toBe("low");
  });
  it("blocks enabling zero or expired-only stock but permits positive stock", () => {
    expect(canEnableMedicine({ stock: "0.000" })).toBe(false);
    expect(canEnableMedicine({ stock: 100, expiry_date: "2000-01-01" })).toBe(false);
    expect(canEnableMedicine({ stock: "175.000" })).toBe(true);
  });
  it("accepts blank or whole minimums and rejects negative or fractional values", () => {
    expect(minimumStockError("")).toBeNull(); expect(minimumStockError("5")).toBeNull();
    expect(minimumStockError("-1")).not.toBeNull(); expect(minimumStockError("1.5")).not.toBeNull();
  });
});