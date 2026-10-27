import { describe, it, expect } from "vitest";
import { buildCombinations, syncVariantRows, totalVariantStock, validateVariantRows, buildStockMatrix, variantStockState, normalizeOptions, getVariantStockAlerts, variantThreshold } from "./variants";

describe("variants", () => {
  it("builds every size × colour combination", () => {
    const c = buildCombinations([{ name: "Size", values: ["M", "L"] }, { name: "Colour", values: ["Red", "Black"] }]);
    expect(c).toHaveLength(4);
    expect(c[0]).toEqual({ Size: "M", Colour: "Red" });
  });

  it("caps options at 3 and drops duplicate values", () => {
    const o = normalizeOptions([
      { name: "A", values: ["1", "1 ", ""] }, { name: "B", values: ["x"] }, { name: "C", values: ["y"] }, { name: "D", values: ["z"] },
    ]);
    expect(o).toHaveLength(3);
    expect(o[0].values).toEqual(["1"]);
  });

  it("keeps entered stock when a new value is added", () => {
    const first = syncVariantRows([{ name: "Weight", values: ["200 g"] }], [], { price: "50" });
    first[0].stock = "12";
    const next = syncVariantRows([{ name: "Weight", values: ["200 g", "400 g"] }], first, { price: "90" });
    expect(next[0].stock).toBe("12");
    expect(next[1].price).toBe("90");
  });

  it("totals stock across variants ignoring negatives", () => {
    expect(totalVariantStock([{ stock: 7 }, { stock: 3 }, { stock: -2 }, { stock: null }])).toBe(10);
  });

  it("rejects duplicate barcodes and missing stock", () => {
    const rows = syncVariantRows([{ name: "Size", values: ["M", "L"] }], [], { price: "10" });
    expect(validateVariantRows(rows)).toMatch(/stock/);
    rows.forEach(r => { r.stock = "1"; r.barcode = "ABC"; });
    expect(validateVariantRows(rows)).toMatch(/barcode/);
  });

  it("flags low and out of stock per variant", () => {
    expect(variantStockState(0, 5)).toBe("out");
    expect(variantStockState(2, 5)).toBe("low");
    expect(variantStockState(9, 5)).toBe("ok");
  });

  it("builds a colour × size matrix", () => {
    const m = buildStockMatrix([
      { option_values: { Size: "L", Colour: "Black" }, stock: 7 },
      { option_values: { Size: "M", Colour: "Black" }, stock: 2 },
    ], "Colour", "Size");
    expect(m.rows).toEqual(["Black"]);
    expect(m.cells["Black::L"]).toBe(7);
  });

  const products = [{ id: "shirt", name: "T-shirt", category_id: "clothing" }];
  it("alerts for specific sizes and colours despite healthy total stock", () => {
    const alerts = getVariantStockAlerts(products, { shirt: [
      { id: "m", name: "M / Red", stock: 2, low_stock_threshold: 3 },
      { id: "l", name: "L / Red", stock: 100, low_stock_threshold: 3 },
    ] }, 10);
    expect(alerts.map(a => [a.itemName, a.variantName, a.stock, a.threshold, a.state])).toEqual([["T-shirt", "M / Red", 2, 3, "low"]]);
  });
  it("includes the threshold boundary and inherits the default when blank", () => {
    expect(getVariantStockAlerts(products, { shirt: [{ id: "m", name: "M", stock: 10, low_stock_threshold: null }] }, 10)[0]?.state).toBe("low");
    expect(variantThreshold(0, 10)).toBe(0);
  });
  it("shows sold-out variants first and skips untracked stock", () => {
    const alerts = getVariantStockAlerts(products, { shirt: [
      { id: "low", name: "M", stock: 1 }, { id: "none", name: "L", stock: null },
      { id: "out", name: "XL", stock: 0, low_stock_threshold: 0 },
    ] }, 10);
    expect(alerts.map(a => [a.variantId, a.state])).toEqual([["out", "out"], ["low", "low"]]);
  });
  it("removes an alert when that variant is replenished", () => {
    const variants = { shirt: [{ id: "m", name: "M", stock: 2, low_stock_threshold: 5 }] };
    expect(getVariantStockAlerts(products, variants, 10)).toHaveLength(1);
    variants.shirt[0].stock = 6;
    expect(getVariantStockAlerts(products, variants, 10)).toHaveLength(0);
  });
  it("never includes variants from products outside the active store inventory", () => {
    expect(getVariantStockAlerts(products, { other: [{ id: "other", name: "200g", stock: 0 }] }, 10)).toEqual([]);
  });
  it("rejects invalid thresholds while accepting blank and zero", () => {
    const rows = syncVariantRows([{ name: "Weight", values: ["200g"] }], [], { price: "20" });
    rows[0].stock = "5";
    rows[0].low_stock_threshold = "-1";
    expect(validateVariantRows(rows)).toMatch(/threshold/);
    rows[0].low_stock_threshold = "Infinity";
    expect(validateVariantRows(rows)).toMatch(/threshold/);
    rows[0].low_stock_threshold = "0";
    expect(validateVariantRows(rows)).toBeNull();
    rows[0].low_stock_threshold = "";
    expect(validateVariantRows(rows)).toBeNull();
  });
});
