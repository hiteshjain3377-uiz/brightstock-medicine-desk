/**
 * Per-store IndexedDB database for the Local plan.
 *
 * Each store gets its own database (`SALEzy-local-<storeId>`) so multi-tenant
 * data inside the same browser profile stays cleanly separated.
 *
 * The schema mirrors the relevant slice of the Supabase tables so the same
 * UI types continue to work without translation layers.
 */
import { openDB, type IDBPDatabase } from "idb";
import { withDesktopMirror } from "./desktop-mirror";

export const LOCAL_DB_VERSION = 2;

export type LocalStoreName =
  | "orders"
  | "order_items"
  | "catalog_items"
  | "catalog_categories"
  | "item_variants"
  | "item_modifiers"
  | "store_counters"
  | "store_tables"
  | "table_reservations"
  | "customer_stamps"
  | "stamp_settings"
  | "promo_codes"
  | "loyalty_discounts"
  | "discount_milestones"
  | "expenses"
  | "food_aggregators"
  | "inventory_movements"
  | "customers"
  | "customer_dues"
  | "customer_due_ledger"
  | "dues_audit_log"
  | "customer_memberships"
  | "membership_plans"
  | "membership_settings"
  | "stamp_reminder_logs"
  | "khata_entries"
  | "cash_register"
  | "settings"
  | "bill_records"
  | "operational_expenses"
  | "expense_vendors"
  | "inventory_purchases"
  | "stock_items"
  | "vendor_settlements"
  | "customer_returns"
  | "purchase_returns"
  | "gst_filings"
  | "gstr2b_invoices";

const handles = new Map<string, Promise<IDBPDatabase>>();
const upgradeLocks = new Map<string, Promise<IDBPDatabase>>();

function createLocalObjectStore(db: IDBPDatabase, name: string) {
  if (db.objectStoreNames.contains(name)) return;
  if (name === "orders") {
    const s = db.createObjectStore("orders", { keyPath: "id" });
    s.createIndex("byCreatedAt", "created_at");
    s.createIndex("byStatus", "status");
    s.createIndex("byOrderNumber", "order_number", { unique: false });
    return;
  }
  if (name === "order_items") {
    const s = db.createObjectStore("order_items", { keyPath: "id" });
    s.createIndex("byOrder", "order_id");
    return;
  }
  if (name === "catalog_items") {
    const s = db.createObjectStore("catalog_items", { keyPath: "id" });
    s.createIndex("byCategory", "category_id");
    return;
  }
  if (name === "inventory_movements") {
    const s = db.createObjectStore("inventory_movements", { keyPath: "id" });
    s.createIndex("byItem", "catalog_item_id");
    return;
  }
  if (name === "customers") {
    const s = db.createObjectStore("customers", { keyPath: "id" });
    s.createIndex("byPhone", "phone");
    return;
  }
  if (name === "khata_entries") {
    const s = db.createObjectStore("khata_entries", { keyPath: "id" });
    s.createIndex("byPhone", "customer_phone");
    s.createIndex("byCreatedAt", "created_at");
    return;
  }
  if (name === "cash_register") {
    const s = db.createObjectStore("cash_register", { keyPath: "id" });
    s.createIndex("byDate", "date");
    s.createIndex("byCreatedAt", "created_at");
    return;
  }
  if (name === "settings") {
    db.createObjectStore("settings", { keyPath: "key" });
    return;
  }
  db.createObjectStore(name, { keyPath: "id" });
}

/**
 * Ensure the given object store exists in the per-store IndexedDB.
 * Reopens the database with a bumped version if the store is missing,
 * and refreshes the cached handle so callers don't reuse a closing db.
 */
export async function ensureLocalStore(storeId: string, name: string, peerStores: string[] = [name]): Promise<IDBPDatabase> {
  return withDesktopMirror(await ensureLocalStoreRaw(storeId, name, peerStores));
}

async function ensureLocalStoreRaw(storeId: string, name: string, peerStores: string[] = [name]): Promise<IDBPDatabase> {
  const wanted = Array.from(new Set([name, ...peerStores]));
  const locked = upgradeLocks.get(storeId);
  if (locked) await locked;

  const db = await getLocalDbRaw(storeId);
  const pending = upgradeLocks.get(storeId);
  if (pending) {
    const upgraded = await pending;
    if (wanted.every((storeName) => upgraded.objectStoreNames.contains(storeName))) return upgraded;
  }
  if (wanted.every((storeName) => db.objectStoreNames.contains(storeName))) return db;

  const upgrade = (async () => {
    db.close();
    handles.delete(storeId);
    const latest = await openDB(localDbName(storeId));
    const nextVersion = latest.version + 1;
    latest.close();
    const p = openDB(localDbName(storeId), nextVersion, {
      upgrade(udb) {
        for (const storeName of wanted) createLocalObjectStore(udb, storeName);
      },
      blocked() {
        console.warn(`[local-db] upgrade blocked for ${storeId} -> v${nextVersion}`);
      },
    });
    handles.set(storeId, p);
    return p;
  })();

  upgradeLocks.set(storeId, upgrade);
  try {
    return await upgrade;
  } finally {
    if (upgradeLocks.get(storeId) === upgrade) upgradeLocks.delete(storeId);
  }
}

export function localDbName(storeId: string): string {
  return `SALEzy-local-${storeId}`;
}

export function getLocalDb(storeId: string): Promise<IDBPDatabase> {
  return getLocalDbRaw(storeId).then(withDesktopMirror);
}

function getLocalDbRaw(storeId: string): Promise<IDBPDatabase> {
  if (!storeId) throw new Error("getLocalDb: storeId is required");
  const existing = handles.get(storeId);
  if (existing) return existing;

  const p = openDB(localDbName(storeId), undefined, {
    upgrade(db) {
      // Orders + items
      createLocalObjectStore(db, "orders");
      createLocalObjectStore(db, "order_items");

      // Catalog
      createLocalObjectStore(db, "catalog_items");
      createLocalObjectStore(db, "catalog_categories");

      // Inventory movements (stock log)
      createLocalObjectStore(db, "inventory_movements");

      // Customers
      createLocalObjectStore(db, "customers");

      // Khata
      createLocalObjectStore(db, "khata_entries");

      // Cash register
      createLocalObjectStore(db, "cash_register");

      // Settings (key/value)
      createLocalObjectStore(db, "settings");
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
  for (const name of Array.from(db.objectStoreNames) as string[]) {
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
