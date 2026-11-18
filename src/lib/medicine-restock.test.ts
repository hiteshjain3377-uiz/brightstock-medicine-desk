import { describe, expect, it } from "vitest";
import { allocatePricedBatches, normalizedBatchNumber, planStockReceipt, validateStockReceipt, type StockReceipt } from "./medicine-restock";
import { batchesFromRow, sellableBatchUnits } from "./medicine-batches";
const receipt: StockReceipt = { request_id: "one", batch_number: " a1 ", expiry_date: "2099-05-01", quantity: 20, mrp: 50, price_units: 10 };
const row = { price: 50, units_per_pack: 10, medicine_batches: [{ id: "original", batch_number: "A1", expiry_date: "2099-05-01", qty: 10, mrp: 50, price_units: 10 }] };
describe("medicine restocking", () => {
  it("normalizes surrounding spaces and case", () => expect(normalizedBatchNumber(" a1 ")).toBe("A1"));
  it("adds 2 strips of 10 as 20 base units into the same batch", () => {
    const plan = planStockReceipt(row, receipt); expect(plan.batch?.id).toBe("original"); expect(plan.payload?.stock).toBe(30); expect(plan.payload?.medicine_batches).toHaveLength(1);
  });
  it("creates a new batch for a new number", () => expect(planStockReceipt(row, { ...receipt, batch_number: "B2" }).payload?.medicine_batches).toHaveLength(2));
  it("requires explicit confirmation for different expiry", () => expect(planStockReceipt(row, { ...receipt, expiry_date: "2099-06-01" }).payload).toBeNull());
  it("keeps the old MRP and quantity when a different price lot is confirmed", () => {
    const changed = { ...receipt, mrp: 60 }; expect(planStockReceipt(row, changed).conflict).toBeTruthy();
    const saved = planStockReceipt(row, { ...changed, confirm_conflict: true }).payload?.medicine_batches;
    expect(saved?.map(b => [b.qty, b.mrp])).toEqual([[10, 50], [20, 60]]);
  });
  it("MFG is optional but cannot be after expiry", () => { expect(validateStockReceipt(receipt)).toBeNull(); expect(validateStockReceipt({ ...receipt, manufacture_date: "2099-06-01" })).toBeTruthy(); });
  it("rejects fractional base quantities without rounding", () => expect(validateStockReceipt({ ...receipt, quantity: 1.5 })).toBeTruthy());
  it("expired receipts require quarantine and never become sellable", () => {
    expect(validateStockReceipt({ ...receipt, expiry_date: "2020-01-01" })).toBeTruthy();
    const p = planStockReceipt({}, { ...receipt, expiry_date: "2020-01-01", quarantine: true }); expect(sellableBatchUnits(p.payload?.medicine_batches ?? [])).toBe(0);
  });
  it("preserves all metadata when reading batch JSON", () => expect(batchesFromRow({ medicine_batches: [{ ...row.medicine_batches[0], supplier: "Supplier", status: "quarantined" }] })[0]).toMatchObject({ supplier: "Supplier", mrp: 50, status: "quarantined" }));
  it("allocates FEFO with separate price snapshots", () => {
    const r = allocatePricedBatches({ ...row, medicine_batches: [...row.medicine_batches, { id: "later", batch_number: "B", expiry_date: "2099-06-01", qty: 30, mrp: 60, price_units: 10 }] }, 12);
    expect(r.allocations.map(a => [a.batch.id, a.units, a.unitPrice])).toEqual([["original", 10, 5], ["later", 2, 6]]);
  });
  it("does not assemble sealed strips from different batch remnants", () => { const r = allocatePricedBatches({ medicine_batches: [{ ...row.medicine_batches[0], qty: 5 }, { ...row.medicine_batches[0], id: "second", qty: 5 }] }, 10, 10); expect(r.shortfall).toBe(10); });
  it("excludes quarantined stock from FEFO", () => expect(allocatePricedBatches({ ...row, medicine_batches: [{ ...row.medicine_batches[0], status: "quarantined" }] }, 1).shortfall).toBe(1));
});