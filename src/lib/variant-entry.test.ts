import { describe, expect, it, vi, afterEach } from "vitest";
import { collectVariantRows, effectiveVariantDates, EMPTY_VARIANT_DRAFT, validateDates } from "./variant-entry";
import { getVariantExpiryEntries } from "./variant-expiry";

const draft = { ...EMPTY_VARIANT_DRAFT, name: "1kg", price: "60", stock: "5" };
const parent = { manufacture_date: "2026-10-01", expiry_date: "2026-12-31" };
afterEach(() => vi.useRealTimers());
describe("variant dates", () => {
  it("keeps the 1kg expiry independent of the item", () => {
    expect(effectiveVariantDates({ use_item_dates: false, expiry_date: "2026-11-15" }, parent).expiry_date).toBe("2026-11-15");
  });
  it("keeps the 5kg expiry independent when item dates change", () => {
    expect(effectiveVariantDates({ use_item_dates: false, expiry_date: "2027-01-20" }, { expiry_date: "2026-10-31" }).expiry_date).toBe("2027-01-20");
  });
  it("preserves item-date inheritance for old variants", () => {
    expect(effectiveVariantDates({}, parent)).toEqual(parent);
  });
  it("allows explicitly undated variants without inheriting", () => {
    expect(effectiveVariantDates({ use_item_dates: false, expiry_date: "" }, parent).expiry_date).toBe("");
  });
  it("rejects invalid calendar dates", () => expect(validateDates({ expiry_date: "2026-02-30" })).not.toBeNull());
  it("rejects expiry before manufacture", () => expect(validateDates({ manufacture_date: "2026-11-01", expiry_date: "2026-10-31" })).not.toBeNull());
  it("allows omitted dates", () => expect(validateDates({ expiry_date: "2026-11-15" })).toBeNull());
  it("lists only the expiring variant, not the parent or healthy sibling", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-10-31T12:00:00Z"));
    const result = getVariantExpiryEntries([{ id: "rice", name: "Rice", stock: 20, expiry_date: "2026-10-01" }], {
      rice: [{ id: "1", name: "1kg", stock: 5, use_item_dates: false, expiry_date: "2026-11-01" },
        { id: "5", name: "5kg", stock: 15, use_item_dates: false, expiry_date: "2027-01-20" }],
    }, 2);
    expect(result.map(r => [r.variantName, r.stock])).toEqual([["1kg", 5]]);
  });
});
describe("pending variant saving", () => {
  it("includes the single last variant without plus", () => expect(collectVariantRows([], draft, "", parent).rows.map(r => r.name)).toEqual(["1kg"]));
  it("includes the final draft after a confirmed variant without duplicating either", () => {
    const rows = collectVariantRows([], draft, "", parent).rows;
    expect(collectVariantRows(rows, { ...draft, name: "5kg" }, "", parent).rows.map(r => r.name)).toEqual(["1kg", "5kg"]);
  });
  it("ignores an empty draft after plus", () => {
    const rows = collectVariantRows([], draft, "", parent).rows;
    expect(collectVariantRows(rows, EMPTY_VARIANT_DRAFT, "", parent).rows).toEqual(rows);
  });
  it("does not mutate the existing rows when validation fails", () => {
    const rows = collectVariantRows([], draft, "", parent).rows;
    expect(collectVariantRows(rows, { ...draft, name: "" }, "", parent).error).not.toBeNull();
    expect(rows).toHaveLength(1);
  });
  it("rejects duplicate names case insensitively", () => {
    const rows = collectVariantRows([], draft, "", parent).rows;
    expect(collectVariantRows(rows, { ...draft, name: "1KG" }, "", parent).error).not.toBeNull();
  });
  it("rejects duplicate barcodes in confirmed and pending rows", () => {
    const rows = collectVariantRows([], { ...draft, barcode: "123" }, "", parent).rows;
    expect(collectVariantRows(rows, { ...draft, name: "5kg", barcode: "123" }, "", parent).error).not.toBeNull();
  });
  it("uses the item price and zero stock defaults", () => {
    expect(collectVariantRows([], { ...draft, price: "", stock: "" }, "20", parent).rows[0]).toMatchObject({ price: "20", stock: "0" });
  });
  it("validates the effective inherited dates", () => {
    expect(collectVariantRows([], draft, "", { manufacture_date: "2027-01-01", expiry_date: "2026-12-31" }).error).not.toBeNull();
  });
});