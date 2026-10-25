/**
 * Offline-first local store (Dexie / IndexedDB).
 *
 * Deliberately separate from:
 *   - `salezy-offline`      (legacy public-menu order queue in src/lib/offline-db.ts)
 *   - `salezy-local-<id>`   (Local-plan full offline database in src/data/indexeddb)
 *
 * so nothing that already works is disturbed.
 */
import Dexie, { type Table } from "dexie";

export type SyncEntity =
  | "orders"
  | "order_items"
  | "order_status"
  | "table_status"
  | "cash_register"
  | "counter_expenses"
  | "catalog_items"
  | "inventory_stock_outs";

export type SyncOp = "insert" | "update" | "delete";

export type SyncStatus = "pending" | "syncing" | "failed" | "conflict";

export interface SyncQueueItem {
  id: string;
  store_id: string;
  entity: SyncEntity;
  op: SyncOp;
  /** Primary key of the affected row (client-generated uuid). */
  row_id: string;
  payload: Record<string, unknown>;
  /** For conflict detection (cash register): updated_at seen when the row was read. */
  base_updated_at?: string | null;
  created_at: string;
  status: SyncStatus;
  retry_count: number;
  next_attempt_at: number;
  last_error?: string | null;
  label?: string;
}

export interface LocalRow {
  id: string;
  store_id: string;
  entity: SyncEntity;
  data: Record<string, unknown>;
  created_at: string;
  synced: 0 | 1;
}

export interface CachedRead {
  key: string;
  payload: unknown;
  fetched_at: string;
}

class OfflineDb extends Dexie {
  declare sync_queue: Table<SyncQueueItem, string>;
  declare local_rows: Table<LocalRow, string>;
  declare cached_reads: Table<CachedRead, string>;

  constructor() {
    super("salezy-offline-v2");
    this.version(1).stores({
      sync_queue: "id, store_id, entity, status, created_at, next_attempt_at",
      local_rows: "id, store_id, entity, created_at, synced",
      cached_reads: "key, fetched_at",
    });
  }
}

export const offlineDb = new OfflineDb();

// A second tab holding an older version can block an upgrade forever, which
// would hang every cached read. Close this connection when that happens so the
// other tab proceeds and our own reads fail fast (and are time-boxed anyway).
offlineDb.on("versionchange", () => {
  offlineDb.close();
  return false;
});
offlineDb.on("blocked", () => false);
void offlineDb.open().catch(() => {
  /* private mode / storage disabled — caching is best-effort */
});

export function newId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  // Extremely old browsers only.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Stable short device tag used to make offline bill numbers collision-proof. */
export function getDeviceTag(): string {
  const k = "salezy:device-tag";
  try {
    let v = localStorage.getItem(k);
    if (!v) {
      v = Math.random().toString(36).slice(2, 5).toUpperCase();
      localStorage.setItem(k, v);
    }
    return v;
  } catch {
    return "DEV";
  }
}
