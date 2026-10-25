import { describe, expect, it } from "vitest";
import { countSyncChanges } from "./sync-counts";
import type { SyncQueueItem } from "./db";

const item = (entity: SyncQueueItem["entity"], rowId: string, extra: Partial<SyncQueueItem> = {}): SyncQueueItem => ({
  id: rowId, store_id: "store-a", entity, row_id: rowId, op: "insert", payload: {},
  created_at: "2026-10-25T13:30:00Z", status: "pending", retry_count: 0, next_attempt_at: 0, ...extra,
});

describe("sync action counts", () => {
  it("counts a bill and two lines as one action", () => {
    expect(countSyncChanges([item("orders", "bill"), item("order_items", "line-1", { payload: { order_id: "bill" } }), item("order_items", "line-2", { payload: { order_id: "bill" } })], "store-a").pending).toBe(1);
  });
  it("excludes another store's pending and failed changes", () => {
    expect(countSyncChanges([item("orders", "a"), item("orders", "b", { store_id: "store-b", status: "failed" })], "store-a")).toEqual({ pending: 1, failed: 0, conflict: 0 });
  });
  it("returns no changes after sign-out", () => {
    expect(countSyncChanges([item("orders", "bill")], null)).toEqual({ pending: 0, failed: 0, conflict: 0 });
  });
  it("reports syncing, failure and conflict groups separately", () => {
    expect(countSyncChanges([item("orders", "a", { status: "syncing" }), item("orders", "b", { status: "failed" }), item("cash_register", "c", { status: "conflict" })], "store-a")).toEqual({ pending: 1, failed: 1, conflict: 1 });
  });
});