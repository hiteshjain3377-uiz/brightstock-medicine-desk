import { describe, it, expect } from "vitest";
import { manufacturerSales, slowMovingStock } from "./pharmacy-reports";

const now = new Date("2026-11-13T12:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();
const item = { id: "med", name: "Medicine", stock: 100, created_at: ago(100) };
const sale = (days: number, status = "completed") => ({ id: "bill", status, created_at: ago(days), total_amount: 100,
  salezy_order_items: [{ catalog_item_id: "med", quantity: 1, total_price: 100 }] });

describe("pharmacy stock inactivity", () => {
  it.each([30, 60, 90] as const)("includes exactly %i days without a sale and excludes one day earlier", days => {
    expect(slowMovingStock([item], [sale(days)], days, now)[0]?.inactiveDays).toBe(days);
    expect(slowMovingStock([item], [sale(days - 1)], days, now)).toEqual([]);
  });
  it("uses the most recent sale including pack and variant lines linked to their parent", () => {
    expect(slowMovingStock([item], [sale(80), sale(2)], 30, now)).toEqual([]);
  });
  it("excludes sold-out stock, new never-sold medicines and unknown inventory age", () => {
    expect(slowMovingStock([{ ...item, stock: 0 }, { ...item, created_at: ago(2) }, { ...item, created_at: null }], [], 30, now)).toEqual([]);
  });
  it("includes aged never-sold stock but ignores deleted and rejected bills", () => {
    expect(slowMovingStock([item], [sale(1, "deleted"), sale(1, "rejected")], 90, now)[0]).toMatchObject({ lastSale: null, inactiveDays: 100 });
  });
});

describe("manufacturer revenue", () => {
  it("ranks companies by allocated final-bill revenue and combines company names case-insensitively", () => {
    const rows = manufacturerSales([{ ...item, manufacturer: " ACME " }, { ...item, id: "other", manufacturer: "acme" }], [{
      ...sale(1), total_amount: 315.75, salezy_order_items: [{ catalog_item_id: "med", total_price: 100 }, { catalog_item_id: "other", total_price: 200 }],
    }]);
    expect(rows).toEqual([{ name: "ACME", revenue: 315.75, bills: 1, share: 100 }]);
  });
  it("prefers manufacturer, falls back to historical brand and retains unassigned sales", () => {
    const rows = manufacturerSales([{ ...item, manufacturer: "Maker", brand: "Brand" }, { ...item, id: "other", brand: "Legacy" }], [{
      ...sale(1), total_amount: 100, salezy_order_items: [{ catalog_item_id: "med", total: 60 }, { catalog_item_id: "other", total: 30 }, { catalog_item_id: null, total: 10 }],
    }, sale(1, "deleted")]);
    expect(rows.map(row => [row.name, row.revenue, row.share])).toEqual([["Maker", 60, 60], ["Legacy", 30, 30], ["Unassigned", 10, 10]]);
  });
});