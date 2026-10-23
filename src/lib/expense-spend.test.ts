import { describe, expect, it } from "vitest";
import { expenseSpendType, expensePaymentStatus, expenseAmounts, rawMaterialBreakdown } from "./expense-spend";

describe("expense spend separation", () => {
  it("keeps raw materials separate from operational and inventory", () => {
    expect(expenseSpendType({ expense_type: "raw_material" })).toBe("raw_material");
    expect(expenseSpendType({ expense_type: "inventory" })).toBe("inventory");
  });
  it("unknown and empty types remain operational", () => {
    expect(expenseSpendType({ expense_type: "other" })).toBe("operational");
    expect(expenseSpendType({})).toBe("operational");
  });
  it("excludes settlement and vendor payments from spend", () => {
    expect(expenseSpendType({ expense_type: "raw_material", category: "Vendor Settlement" })).toBe("payment");
    expect(expenseSpendType({ expense_type: "settlement" })).toBe("payment");
    expect(expenseSpendType({ expense_type: "vendor" })).toBe("payment");
  });
  it("uses the recorded inclusive amount and exact tax amount", () => {
    expect(expenseAmounts({ amount: 118, tax_amount: 18 })).toEqual({ base: 100, gst: 18, total: 118 });
  });
  it("reads all three payment statuses from vendor dues", () => {
    expect(expensePaymentStatus("DUE:50|PAID:68")).toBe("Partially Paid");
    expect(expensePaymentStatus("DUE:118|PAID:0")).toBe("Unpaid");
    expect(expensePaymentStatus("DUE:0|PAID:118")).toBe("Paid");
  });
  it("includes raw material spend once in item, vendor and month breakdowns", () => {
    const rows = [{ amount: 118, vendor_name: "Supplier", expense_date: "2026-10-23", line_items: [{ name: "Packaging", qty: 2, rate: 50, gst: 18 }] }];
    expect(rawMaterialBreakdown(rows, "item")).toEqual([{ name: "Packaging", total: 118 }]);
    expect(rawMaterialBreakdown(rows, "vendor")).toEqual([{ name: "Supplier", total: 118 }]);
    expect(rawMaterialBreakdown(rows, "month")).toEqual([{ name: "2026-10", total: 118 }]);
  });
});