import { describe, it, expect, vi } from "vitest";
vi.mock("./supabase", () => ({ supabase: {} }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("./order-staff-session", () => ({ resolveOrderStaffToken: vi.fn() }));
import { removeBatchQuantity, batchUnitCost } from "./batch-stock-out";
import { batchExpiryAlerts, sellableBatchUnits, type MedicineBatch } from "./medicine-batches";
import { remainingMedicineStock } from "./medicine-substitutes";

const date = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const batch = (id: string, qty: number, days: number): MedicineBatch => ({ id, qty, batch_number: id, expiry_date: date(days) });
describe("expiry stock-out rules", () => {
  it("values loose stock at purchase cost per base unit, not per strip", () => { expect(batchUnitCost(30,10)).toBe(3); });
  it("does not invent a purchase cost when it is missing", () => { expect(batchUnitCost(null,10)).toBeNull(); });
  for (const days of [30,60,90]) it(`includes day ${days} and excludes day ${days+1}, retaining expired batches`, () => {
    expect(batchExpiryAlerts([{ id:"m", name:"Medicine", medicine_batches:[batch("expired",2,-1),batch("edge",5,days),batch("later",7,days+1)] }], days).map(a=>a.batch_number)).toEqual(["expired","edge"]);
  });
  it("uses required medicine batch/expiry and its own stock without a separate batch form", () => {
    expect(batchExpiryAlerts([{id:"m",name:"Medicine",batch_number:"B-101",expiry_date:date(20),stock:17}],30)[0]).toMatchObject({batchId:"item:m",batch_number:"B-101",qty:17});
  });
  it("partially removes only the selected batch", () => {
    expect(removeBatchQuantity([batch("one",10,20),batch("two",15,40)],"one",3).map(b=>b.qty)).toEqual([7,15]);
  });
  it("retains zero quantity batches for audit but removes them from alerts", () => {
    const next=removeBatchQuantity([batch("one",10,-1)],"one",10);
    expect(next).toHaveLength(1);
    expect(next[0].qty).toBe(0);
    expect(batchExpiryAlerts([{id:"m",name:"Medicine",medicine_batches:next}])).toEqual([]);
  });
  it("rejects quantities exceeding stock", () => { expect(()=>removeBatchQuantity([batch("one",10,20)],"one",11)).toThrow(); });
  it("rejects fractional quantities", () => { expect(()=>removeBatchQuantity([batch("one",10,20)],"one",1.5)).toThrow(); });
  it("blocks expired stock at POS while preserving unexpired stock", () => {
    const batches=[batch("expired",20,-1),batch("safe",8,40)];
    expect(sellableBatchUnits(batches)).toBe(8);
    expect(remainingMedicineStock({id:"m",name:"Medicine",price:5,stock:28,expiry_date:date(-1),medicine_batches:batches},undefined,[{itemId:"m",quantity:3}])).toBe(5);
  });
  it("blocks medicine-level expired stock without batch JSON", () => {
    expect(remainingMedicineStock({id:"m",name:"Medicine",price:5,stock:17,expiry_date:date(-1)},undefined,[])).toBe(0);
  });
});