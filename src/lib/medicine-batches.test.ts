import { describe, it, expect, vi } from "vitest";
import { allocateFefo, batchesFromRow, batchExpiryAlerts, batchPayload, type MedicineBatch } from "./medicine-batches";
import { packagingFromRow, packOptionsFromRow, resolveSellChoice, sellChoices } from "./medicine-packaging";

const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const b = (id: string, exp: string | null, qty: number): MedicineBatch => ({ id, batch_number: id, expiry_date: exp, qty });

describe("medicine batches", () => {
  it("15-day alerts include expired and day-15 stock but exclude day-16 and empty batches", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 17, 12));
    try {
      const alerts = batchExpiryAlerts([{ id: "m", name: "Med", medicine_batches: [b("expired", "2026-11-16", 3), b("boundary", "2026-12-02", 5), b("later", "2026-12-03", 7), b("empty", "2026-11-20", 0)] }], 15);
      expect(alerts.map(a => [a.batchId, a.qty, a.days])).toEqual([["expired", 3, -1], ["boundary", 5, 15]]);
    } finally {
      vi.useRealTimers();
    }
  });
  it("preserves 175.000 whole units from required fields and saved batch JSON", () => {
    const row = { id: "m", batch_number: "B", expiry_date: day(20), stock: "175.000" };
    expect(batchesFromRow(row)[0]?.qty).toBe(175);
    const saved = batchesFromRow({ medicine_batches: [{ id: "b", batch_number: "B", expiry_date: day(20), qty: "175.000" }] });
    expect(allocateFefo(saved, 3).batches[0]?.qty).toBe(172);
    expect(batchExpiryAlerts([{ ...row, name: "Medicine", stock: 175 }], 30)[0]?.qty).toBe(175);
  });
  it("sells the earliest-expiring batch first and skips expired batches", () => {
    const r = allocateFefo([b("late", day(300), 50), b("old", day(-2), 20), b("soon", day(30), 8)], 12);
    expect(r.allocations.map(a => [a.batch_id, a.qty])).toEqual([["soon", 8], ["late", 4]]);
    expect(r.batches.find(x => x.id === "old")!.qty).toBe(20);
    expect(r.shortfall).toBe(0);
  });
  it("alerts stocked batches expiring within 90 days, not 91", () => {
    const alerts = batchExpiryAlerts([{ id: "m", name: "Med", medicine_batches: [b("a", day(90), 5), b("b", day(91), 5), b("c", day(10), 0), b("d", day(-1), 3)] }]);
    expect(alerts.map(a => a.batch_number)).toEqual(["d", "a"]);
  });
  it("stock is the batch total and expiry is the earliest stocked batch", () => {
    const p = batchPayload([b("x", day(200), 30), b("y", day(60), 10), b("z", day(5), 0)]);
    expect(p.stock).toBe(40);
    expect(p.expiry_date).toBe(day(60));
    expect(p.batch_number).toBe("y");
  });
});

describe("multiple pack sizes", () => {
  const pk = packagingFromRow({ base_unit: "Tablet", pack_unit: "Strip", units_per_pack: 10, allow_loose_sale: true });
  const opts = packOptionsFromRow({ pack_options: [{ units: 15, price: 45, label: "" }, { units: 10, price: 1, label: "dup" }] });
  it("a strip of 15 uses 15 tablets at its own price; strip of 10 uses 10", () => {
    expect(resolveSellChoice("alt:15", 30, pk, opts)).toMatchObject({ units: 15, price: 45, label: "Strip of 15" });
    expect(resolveSellChoice("pack", 30, pk, opts)).toMatchObject({ units: 10, price: 30 });
    expect(resolveSellChoice("loose", 30, pk, opts)).toMatchObject({ units: 1, price: 3 });
  });
  it("ignores an extra size equal to the main pack", () => {
    expect(sellChoices(30, pk, opts).map(c => c.mode)).toEqual(["pack", "alt:15", "loose"]);
  });
});
