import "fake-indexeddb/auto";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ online: false, mode: "cloud", failOrders: false, failItems: false, calls: [] as Array<{ table: string; payload: any }> }));
vi.mock("./connectivity", () => ({ isOnlineNow: () => state.online, isNetworkError: () => false, subscribeConnectivity: () => () => {} }));
vi.mock("@/lib/storage-mode", () => ({ getStorageModeSync: () => state.mode }));
vi.mock("@/lib/demo-supabase", () => ({ isDemoMode: () => false }));
vi.mock("@/lib/shared-backend", () => ({ sharedBackendClient: { from: (table: string) => ({
  upsert: async (payload: any) => { state.calls.push({ table, payload }); return { error: table === "medico_orders" && state.failOrders || table === "medico_order_items" && state.failItems ? { message: "Access denied" } : null }; },
}) } }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: () => { throw new Error("Unexpected online insert"); } } }));
vi.mock("@/lib/local-supabase", () => ({ isLocalRoutable: () => true, localFrom: () => ({ insert: (row: any) => ({ select: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }) }) }));
import { offlineDb } from "./db";
import { insertRow, insertRows, getUnsyncedRows } from "./writes";
import { runSync, TABLE_FOR_ENTITY, discardItem, retryItem } from "./sync-engine";
import { setOfflineStore } from "./session";

beforeEach(async () => {
  state.online = false; state.mode = "cloud"; state.failOrders = false; state.failItems = false; state.calls = [];
  setOfflineStore("store-a"); await offlineDb.sync_queue.clear(); await offlineDb.local_rows.clear();
});
afterEach(() => { setOfflineStore(null); });
describe("durable SALEzy synchronization", () => {
  it("never discards a financial bill or its lines", async () => {
    const order = await insertRow("store-a", "orders", { order_number: "PROTECTED" });
    await insertRows("store-a", "order_items", [{ order_id: order.data.id, item_name: "Soap" }]);
    for (const entry of await offlineDb.sync_queue.toArray()) await discardItem(entry.id);
    expect(await offlineDb.sync_queue.count()).toBe(2);
  });
  it("retry and discard cannot touch another store's change", async () => {
    await insertRow("store-b", "counter_expenses", { amount: 10 });
    const entry = await offlineDb.sync_queue.toCollection().first();
    if (!entry) throw new Error("Expected a queued expense");
    await offlineDb.sync_queue.update(entry.id, { status: "failed", last_error: "Denied" });
    await retryItem(entry.id); await discardItem(entry.id);
    expect(await offlineDb.sync_queue.get(entry.id)).toMatchObject({ status: "failed", last_error: "Denied" });
  });
  it("retry clears the old failure without changing the saved row ID", async () => {
    await insertRow("store-a", "counter_expenses", { amount: 10 });
    const entry = await offlineDb.sync_queue.toCollection().first();
    if (!entry) throw new Error("Expected a queued expense");
    await offlineDb.sync_queue.update(entry.id, { status: "failed", retry_count: 6, last_error: "Denied" });
    await retryItem(entry.id);
    expect(await offlineDb.sync_queue.get(entry.id)).toMatchObject({ row_id: entry.row_id, status: "pending", retry_count: 0, last_error: null });
  });
  it("saves a UUID order and all line details on the device", async () => {
    const order = await insertRow("store-a", "orders", { order_number: "SALE-1", total_amount: 118 });
    expect(order.queued).toBe(true); expect(order.data.id).toMatch(/^[0-9a-f-]{36}$/);
    await insertRows("store-a", "order_items", [{ order_id: order.data.id, item_name: "Soap", quantity: 1, gst_rate: 18, tax_amount: 18, original_unit_price: 120 }]);
    expect((await getUnsyncedRows("store-a", "order_items"))[0]).toMatchObject({ gst_rate: 18, tax_amount: 18, original_unit_price: 120 });
    expect(state.calls).toHaveLength(0);
  });
  it("sends the parent before items and never targets MENUfy", async () => {
    const order = await insertRow("store-a", "orders", { order_number: "SALE-2" });
    await insertRows("store-a", "order_items", [{ order_id: order.data.id, item_name: "Soap" }]);
    state.online = true; await runSync();
    expect(state.calls.map(c => c.table)).toEqual(["medico_orders", "medico_order_items"]);
    expect(await offlineDb.sync_queue.count()).toBe(0);
    expect(Object.values(TABLE_FOR_ENTITY).every(t => t.startsWith("medico_"))).toBe(true);
  });
  it("keeps items queued when the parent fails", async () => {
    const order = await insertRow("store-a", "orders", { order_number: "SALE-3" });
    await insertRows("store-a", "order_items", [{ order_id: order.data.id, item_name: "Soap" }]);
    state.online = true; state.failOrders = true; await runSync();
    expect(state.calls.map(c => c.table)).toEqual(["medico_orders"]);
    expect(await offlineDb.sync_queue.count()).toBe(2);
  });
  it("retries the same item UUID without creating a new bill", async () => {
    const order = await insertRow("store-a", "orders", { order_number: "SALE-4" });
    await insertRows("store-a", "order_items", [{ order_id: order.data.id, item_name: "Soap" }]);
    state.online = true; state.failItems = true; await runSync();
    const failedId = state.calls[1].payload.id;
    state.failItems = false; await offlineDb.sync_queue.toCollection().modify({ next_attempt_at: 0 }); await runSync();
    expect(state.calls.filter(c => c.table === "medico_orders")).toHaveLength(1);
    expect(state.calls[2].payload.id).toBe(failedId);
  });
  it("never drains another store's queue", async () => {
    await insertRow("store-b", "orders", { order_number: "OTHER" }); state.online = true; await runSync();
    expect(state.calls).toHaveLength(0); expect(await offlineDb.sync_queue.count()).toBe(1);
  });
  it("does not sync after sign-out", async () => {
    await insertRow("store-a", "orders", { order_number: "SIGNED-OUT" }); state.online = true; setOfflineStore(null); await runSync();
    expect(state.calls).toHaveLength(0);
  });
  it("keeps Local-plan operations out of the cloud queue", async () => {
    state.mode = "local";
    const res = await insertRow("store-a", "orders", { order_number: "LOCAL" });
    expect(res.queued).toBe(false); expect(res.data.order_number).toBe("LOCAL");
    state.online = true; await runSync(); expect(state.calls).toHaveLength(0); expect(await offlineDb.sync_queue.count()).toBe(0);
  });
});