/**
 * Offline performance guardrails.
 *
 * These lock in the behaviour that broke before: screens must render from the
 * local snapshot without ever waiting on a network call or a retry timeout,
 * and receipt QR generation must be instant and fully local.
 */
import "fake-indexeddb/auto";
import { describe, expect, it, vi, beforeAll } from "vitest";

import { cq, ck, writeCached } from "./cached-query";
import { buildUpiString, upiQrDataUrl } from "@/lib/qr";

// Every cached read on a screen must be well under this, offline or online.
const BUDGET_MS = 300;

vi.mock("./connectivity", () => ({
  isOnlineNow: () => false,
  useConnectivity: () => ({ isOnline: false }),
  probeConnectivity: async () => false,
}));

/** A query that never settles — stands in for a dead/hanging network. */
const hangingQuery = () => new Promise<never>(() => {});

const STORE = "store-perf-test";

const SCREENS: { screen: string; key: string; payload: unknown }[] = [
  { screen: "POS menu", key: ck(STORE, "catalog:items"), payload: [{ id: "1", name: "Masala Chai", price: 20 }] },
  { screen: "POS settings", key: ck(STORE, "store:pos_settings"), payload: { name: "Test Store", upi_id: "test@upi" } },
  { screen: "Orders", key: ck(STORE, "orders", "2026-09-17"), payload: [{ id: "o1", order_number: "A-1" }] },
  { screen: "Inventory", key: ck(STORE, "inventory"), payload: [{ id: "i1", stock: 4 }] },
  { screen: "Menu management", key: ck(STORE, "catalog:categories:active"), payload: [{ id: "c1", name: "Drinks" }] },
  { screen: "Settings", key: ck(STORE, "store:settings"), payload: { name: "Test Store" } },
];

beforeAll(async () => {
  for (const s of SCREENS) await writeCached(s.key, s.payload);
});

describe("offline cached reads", () => {
  for (const s of SCREENS) {
    it(`${s.screen} renders saved data within ${BUDGET_MS}ms without touching the network`, async () => {
      const started = performance.now();
      const res = await cq(s.key, hangingQuery as never);
      const elapsed = performance.now() - started;

      expect(res.error).toBeNull();
      expect(res.fromCache).toBe(true);
      expect(res.data).toEqual(s.payload);
      expect(elapsed).toBeLessThan(BUDGET_MS);
    });
  }

  it("never substitutes another date's snapshot", async () => {
    const res = await cq(ck(STORE, "orders", "2026-09-18"), hangingQuery as never);
    expect(res.data).toBeNull();
  });

  it("returns immediately (no retry wait) when there is no snapshot at all", async () => {
    const started = performance.now();
    const res = await cq(ck(STORE, "never:cached"), hangingQuery as never);
    expect(performance.now() - started).toBeLessThan(BUDGET_MS);
    expect(res.data).toBeNull();
    expect(res.error).toBeNull();
  });
});

describe("offline receipt printing", () => {
  it("retains the exact bill amount and note in payment QR", () => {
    expect(buildUpiString({ upiId: "test@upi", payeeName: "Test Store", amount: 1416, note: "SALE-1" })).toBe("upi://pay?pa=test%40upi&pn=Test%20Store&am=1416.00&cu=INR&tn=SALE-1");
  });
  it("builds a static UPI QR locally within budget", () => {
    const started = performance.now();
    const url = upiQrDataUrl({ upiId: "test@upi", payeeName: "Test Store", amount: null, note: null }, 120);
    const elapsed = performance.now() - started;

    expect(url.startsWith("data:image/svg+xml")).toBe(true);
    expect(url).not.toContain("qrserver.com");
    expect(url.length).toBeGreaterThan(200);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  });

  it("omits the amount in the offline (static) QR payload", () => {
    const withAmount = upiQrDataUrl({ upiId: "test@upi", payeeName: "Test Store", amount: 250 });
    const staticQr = upiQrDataUrl({ upiId: "test@upi", payeeName: "Test Store", amount: null });
    expect(withAmount).not.toEqual(staticQr);
  });

  it("prints a full receipt worth of QRs quickly", () => {
    const started = performance.now();
    for (let i = 0; i < 20; i++) upiQrDataUrl({ upiId: "test@upi", payeeName: "Test Store", amount: null }, 120);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
