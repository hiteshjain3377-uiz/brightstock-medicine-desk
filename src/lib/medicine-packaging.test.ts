import { describe, expect, it } from "vitest";
import { applyMedicineCategory, presetForCategory, toBaseUnits, formatStock, packagingPreview, packagingFromRow, linePrice, baseUnitsForSale, rescaleStock } from "./medicine-packaging";

const tab = { base_unit: "Tablet", pack_unit: "Strip", units_per_pack: 10, packs_per_box: 10, content_size_value: null, content_size_unit: null, allow_loose_sale: true };

describe("medicine packaging", () => {
  it("preserves custom packing and stock when changing another medicine's category", () => {
    const draft = { category_id: "tablet", packaging_touched: true, base_unit: "Tablet", pack_unit: "Strip", units_per_pack: "15", stock_mode: "pack", stock_qty: "7", price: "45" };
    expect(applyMedicineCategory(draft, "patch", "Patch")).toEqual({ ...draft, category_id: "patch" });
    expect(draft.category_id).toBe("tablet");
  });
  it("still supplies category defaults for untouched medicine packing", () => {
    const draft = { category_id: "", packaging_touched: false, base_unit: "", stock_qty: "" };
    expect(applyMedicineCategory(draft, "tablet", "Tablet")).toMatchObject({ category_id: "tablet", base_unit: "Tablet", pack_unit: "Strip", units_per_pack: "10", stock_mode: "pack", stock_qty: "" });
  });
  it("tablet preset is a strip of 10 with loose sale", () => {
    expect(presetForCategory("Tablet")).toMatchObject({ base_unit: "Tablet", pack_unit: "Strip", units_per_pack: 10, allow_loose_sale: true });
  });
  it("syrup preset is a bottle in carton, loose off, ml", () => {
    expect(presetForCategory("Syrup")).toMatchObject({ base_unit: "Bottle", pack_unit: "Carton", units_per_pack: 1, allow_loose_sale: false, content_size_unit: "ml" });
  });
  it("Other has no preset", () => { expect(presetForCategory("Other")).toBeNull(); });
  it("2 boxes of 10 strips of 10 = 200 tablets", () => { expect(toBaseUnits(2, "box", tab)).toBe(200); });
  it("8 strips = 80 tablets", () => { expect(toBaseUnits(8, "pack", tab)).toBe(80); });
  it("shows 186 tablets as 18 Strips + 6 Tablets", () => { expect(formatStock(186, tab)).toBe("18 Strips + 6 Tablets"); });
  it("shows bottles plainly", () => { expect(formatStock(12, { ...tab, base_unit: "Bottle", units_per_pack: 1, allow_loose_sale: false })).toBe("12 Bottles"); });
  it("preview matches plan wording", () => { expect(packagingPreview(80, 30, tab)).toBe("8 Strips = 80 Tablets in stock. ₹30.00 per Strip, ₹3.00 per Tablet."); });
  it("old rows behave as 1 per pack, loose off", () => { expect(packagingFromRow({ stock: 5 })).toMatchObject({ units_per_pack: 1, allow_loose_sale: false }); });
  it("loose tablet price is MRP / units", () => { expect(linePrice(30, "loose", tab)).toBe(3); expect(linePrice(30, "pack", tab)).toBe(30); });
  it("1 strip deducts 10 tablets; 4 loose deduct 4", () => { expect(baseUnitsForSale(1, "pack", tab)).toBe(10); expect(baseUnitsForSale(4, "loose", tab)).toBe(4); });
  it("changing pack size keeps total tablets by default", () => { expect(rescaleStock(80, 10, 15)).toBe(80); });
});
