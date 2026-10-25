import { openDB, type IDBPDatabase } from "idb";

const DB_NAME = "SALEzy-offline";
const DB_VERSION = 1;

interface OfflineOrder {
  id: string;
  storeId: string;
  data: any;
  createdAt: string;
  synced: boolean;
}

interface CachedCatalogItem {
  id: string;
  storeId: string;
  data: any;
  cachedAt: string;
}

interface CachedCategory {
  id: string;
  storeId: string;
  data: any;
  cachedAt: string;
}

let dbInstance: IDBPDatabase | null = null;

async function getDB() {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Pending orders queue
      if (!db.objectStoreNames.contains("pendingOrders")) {
        const orderStore = db.createObjectStore("pendingOrders", { keyPath: "id" });
        orderStore.createIndex("byStore", "storeId");
        orderStore.createIndex("bySynced", "synced");
      }

      // Cached catalog items
      if (!db.objectStoreNames.contains("catalogItems")) {
        const catalogStore = db.createObjectStore("catalogItems", { keyPath: "id" });
        catalogStore.createIndex("byStore", "storeId");
      }

      // Cached categories
      if (!db.objectStoreNames.contains("catalogCategories")) {
        const catStore = db.createObjectStore("catalogCategories", { keyPath: "id" });
        catStore.createIndex("byStore", "storeId");
      }

      // Cached store settings
      if (!db.objectStoreNames.contains("storeSettings")) {
        db.createObjectStore("storeSettings", { keyPath: "id" });
      }

      // Sync log
      if (!db.objectStoreNames.contains("syncLog")) {
        const syncStore = db.createObjectStore("syncLog", { keyPath: "id", autoIncrement: true });
        syncStore.createIndex("byTimestamp", "timestamp");
      }
    },
  });

  return dbInstance;
}

// ========== Catalog Items ==========

export async function cacheCatalogItems(storeId: string, items: any[]) {
  const db = await getDB();
  const tx = db.transaction("catalogItems", "readwrite");
  // Clear old items for this store
  const index = tx.store.index("byStore");
  let cursor = await index.openCursor(storeId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  // Insert new items
  for (const item of items) {
    await tx.store.put({ id: item.id, storeId, data: item, cachedAt: new Date().toISOString() });
  }
  await tx.done;
}

export async function getCachedCatalogItems(storeId: string): Promise<any[]> {
  const db = await getDB();
  const index = db.transaction("catalogItems", "readonly").store.index("byStore");
  const items = await index.getAll(storeId);
  return items.map((i) => i.data);
}

// ========== Categories ==========

export async function cacheCategories(storeId: string, categories: any[]) {
  const db = await getDB();
  const tx = db.transaction("catalogCategories", "readwrite");
  const index = tx.store.index("byStore");
  let cursor = await index.openCursor(storeId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  for (const cat of categories) {
    await tx.store.put({ id: cat.id, storeId, data: cat, cachedAt: new Date().toISOString() });
  }
  await tx.done;
}

export async function getCachedCategories(storeId: string): Promise<any[]> {
  const db = await getDB();
  const index = db.transaction("catalogCategories", "readonly").store.index("byStore");
  const items = await index.getAll(storeId);
  return items.map((i) => i.data);
}

// ========== Store Settings ==========

export async function cacheStoreSettings(storeId: string, settings: any) {
  const db = await getDB();
  await db.put("storeSettings", { id: storeId, ...settings, cachedAt: new Date().toISOString() });
}

export async function getCachedStoreSettings(storeId: string): Promise<any | null> {
  const db = await getDB();
  const result = await db.get("storeSettings", storeId);
  return result || null;
}

// ========== Pending Orders ==========

export async function addPendingOrder(storeId: string, orderData: any): Promise<string> {
  const db = await getDB();
  const id = `offline-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  await db.put("pendingOrders", {
    id,
    storeId,
    data: { ...orderData, id: orderData.id || crypto.randomUUID(), items: (orderData.items || []).map((item: any) => ({ ...item, id: item.id || crypto.randomUUID() })) },
    createdAt: new Date().toISOString(),
    synced: false,
  });
  return id;
}

export async function getPendingOrders(storeId: string): Promise<OfflineOrder[]> {
  const db = await getDB();
  const index = db.transaction("pendingOrders", "readonly").store.index("byStore");
  return index.getAll(storeId);
}

export async function getUnsyncedOrders(): Promise<OfflineOrder[]> {
  const db = await getDB();
  const all = await db.getAll("pendingOrders");
  return all.filter((o: OfflineOrder) => !o.synced);
}

export async function markOrderSynced(id: string) {
  const db = await getDB();
  const order = await db.get("pendingOrders", id);
  if (order) {
    order.synced = true;
    await db.put("pendingOrders", order);
  }
}

export async function deletePendingOrder(id: string) {
  const db = await getDB();
  await db.delete("pendingOrders", id);
}

// ========== Sync Log ==========

export async function addSyncLog(action: string, details: string, success: boolean) {
  const db = await getDB();
  await db.add("syncLog", {
    action,
    details,
    success,
    timestamp: new Date().toISOString(),
  });
}

export async function getSyncLogs(limit = 20): Promise<any[]> {
  const db = await getDB();
  const all = await db.getAll("syncLog");
  return all.slice(-limit).reverse();
}
