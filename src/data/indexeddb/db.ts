/**
 * Per-store IndexedDB database for the Local plan.
 *
 * Each store gets its own database (`menufy-local-<storeId>`) so multi-tenant
 * data inside the same browser profile stays cleanly separated.
 *
 * The schema mirrors the relevant slice of the Supabase tables so the same
 * UI types continue to work without translation layers.
 */
import { openDB, type IDBPDatabase } from "idb";

export const LOCAL_DB_VERSION = 1;

export type LocalStoreName =
  | "orders"
  | "order_items"
  | "menu_items"
  | "menu_categories"
  | "inventory_movements"
  | "customers"
  | "khata_entries"
  | "cash_register"
  | "settings";

const handles = new Map<string, Promise<IDBPDatabase>>();

/**
 * Ensure the given object store exists in the per-store IndexedDB.
 * Reopens the database with a bumped version if the store is missing,
 * and refreshes the cached handle so callers don't reuse a closing db.
 */
export async function ensureLocalStore(storeId: string, name: string): Promise<IDBPDatabase> {
  let db = await getLocalDb(storeId);
  if (db.objectStoreNames.contains(name)) return db;
  const nextVersion = db.version + 1;
  db.close();
  handles.delete(storeId);
  const p = openDB(localDbName(storeId), nextVersion, {
    upgrade(udb) {
      if (!udb.objectStoreNames.contains(name)) {
        udb.createObjectStore(name, { keyPath: "id" });
      }
    },
    blocked() {
      // another tab is holding the old version open
      console.warn(`[local-db] upgrade blocked for ${storeId} -> v${nextVersion}`);
    },
  });
  handles.set(storeId, p);
  return p;
}

export function localDbName(storeId: string): string {
  return `menufy-local-${storeId}`;
}

export function getLocalDb(storeId: string): Promise<IDBPDatabase> {
  if (!storeId) throw new Error("getLocalDb: storeId is required");
  const existing = handles.get(storeId);
  if (existing) return existing;

  const p = openDB(localDbName(storeId), LOCAL_DB_VERSION, {
    upgrade(db) {
      // Orders + items
      if (!db.objectStoreNames.contains("orders")) {
        const s = db.createObjectStore("orders", { keyPath: "id" });
        s.createIndex("byCreatedAt", "created_at");
        s.createIndex("byStatus", "status");
        s.createIndex("byOrderNumber", "order_number", { unique: false });
      }
      if (!db.objectStoreNames.contains("order_items")) {
        const s = db.createObjectStore("order_items", { keyPath: "id" });
        s.createIndex("byOrder", "order_id");
      }

      // Menu
      if (!db.objectStoreNames.contains("menu_items")) {
        const s = db.createObjectStore("menu_items", { keyPath: "id" });
        s.createIndex("byCategory", "category_id");
      }
      if (!db.objectStoreNames.contains("menu_categories")) {
        db.createObjectStore("menu_categories", { keyPath: "id" });
      }

      // Inventory movements (stock log)
      if (!db.objectStoreNames.contains("inventory_movements")) {
        const s = db.createObjectStore("inventory_movements", { keyPath: "id" });
        s.createIndex("byItem", "menu_item_id");
      }

      // Customers
      if (!db.objectStoreNames.contains("customers")) {
        const s = db.createObjectStore("customers", { keyPath: "id" });
        s.createIndex("byPhone", "phone");
      }

      // Khata
      if (!db.objectStoreNames.contains("khata_entries")) {
        const s = db.createObjectStore("khata_entries", { keyPath: "id" });
        s.createIndex("byPhone", "customer_phone");
        s.createIndex("byCreatedAt", "created_at");
      }

      // Cash register
      if (!db.objectStoreNames.contains("cash_register")) {
        const s = db.createObjectStore("cash_register", { keyPath: "id" });
        s.createIndex("byDate", "date");
        s.createIndex("byCreatedAt", "created_at");
      }

      // Settings (key/value)
      if (!db.objectStoreNames.contains("settings")) {
        db.createObjectStore("settings", { keyPath: "key" });
      }
    },
  });

  handles.set(storeId, p);
  return p;
}

export function uuid(): string {
  return (globalThis.crypto as Crypto).randomUUID();
}

/**
 * Dump every object store for a given store-id as a single JSON-friendly
 * object. Used by Settings → Export local data.
 */
export async function dumpLocalDb(storeId: string): Promise<Record<string, unknown[]>> {
  const db = await getLocalDb(storeId);
  const out: Record<string, unknown[]> = {};
  for (const name of Array.from(db.objectStoreNames)) {
    out[name] = await db.getAll(name);
  }
  return out;
}

/**
 * Re-import a previously-exported dump. Existing rows with the same key are
 * overwritten. Stores that exist on disk but not in the dump are left alone.
 */
export async function restoreLocalDb(
  storeId: string,
  dump: Record<string, unknown[]>,
): Promise<void> {
  const db = await getLocalDb(storeId);
  for (const [name, rows] of Object.entries(dump)) {
    if (!db.objectStoreNames.contains(name)) continue;
    const tx = db.transaction(name, "readwrite");
    for (const row of rows ?? []) {
      await tx.store.put(row);
    }
    await tx.done;
  }
}
