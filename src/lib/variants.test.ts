import { describe, it, expect } from "vitest";
import { buildCombinations, syncVariantRows, totalVariantStock, validateVariantRows, buildStockMatrix, variantStockState, normalizeOptions } from "./variants";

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
});
