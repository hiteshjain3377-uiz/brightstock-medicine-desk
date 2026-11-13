import { sharedBackendClient } from "@/lib/shared-backend";
import { getStorageModeSync } from "@/lib/storage-mode";
import { isDemoMode } from "@/lib/demo-supabase";
import { offlineDb, type SyncEntity, type SyncQueueItem } from "./db";
import { getOfflineStore } from "./session";
import { countSyncChanges } from "./sync-counts";
import { isOnlineNow, isNetworkError, subscribeConnectivity } from "./connectivity";

export const TABLE_FOR_ENTITY: Record<SyncEntity, string> = {
  orders: "medico_orders", order_items: "medico_order_items", order_status: "medico_orders",
  table_status: "medico_store_tables", cash_register: "medico_cash_register",
  counter_expenses: "medico_counter_expenses", catalog_items: "medico_catalog_items",
  inventory_stock_outs: "medico_inventory_stock_outs",
};
const PRIORITY: SyncEntity[] = ["orders", "order_items", "order_status", "table_status", "cash_register", "counter_expenses", "catalog_items", "inventory_stock_outs"];
const listeners = new Set<() => void>();
let counts = { pending: 0, failed: 0, conflict: 0 };
const emptyCounts = { pending: 0, failed: 0, conflict: 0 };
let countsStore: string | null = null;
let running = false;
let timer: ReturnType<typeof setInterval> | undefined;
let unsubscribe: (() => void) | undefined;
const scoped = (item: SyncQueueItem) => item.store_id === getOfflineStore();
async function refreshCounts() {
  const storeId = getOfflineStore();
  const all = await offlineDb.sync_queue.toArray();
  if (getOfflineStore() !== storeId) return;
  const next = countSyncChanges(all, storeId);
  if (countsStore !== storeId || JSON.stringify(next) !== JSON.stringify(counts)) {
    countsStore = storeId; counts = next; listeners.forEach(l => l());
  }
}
export const getSyncCounts = () => countsStore === getOfflineStore() ? counts : emptyCounts;
export function subscribeSyncState(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export async function listAttentionItems() { return (await offlineDb.sync_queue.toArray()).filter(i => scoped(i) && (i.status === "failed" || i.status === "conflict")); }
export async function retryItem(id: string) {
  const item = await offlineDb.sync_queue.get(id);
  if (!item || !scoped(item)) return;
  await offlineDb.sync_queue.update(id, { status: "pending", retry_count: 0, next_attempt_at: 0, last_error: null });
  notifyQueueChanged();
}
export async function discardItem(id: string) {
  const item = await offlineDb.sync_queue.get(id);
  if (!item || !scoped(item)) return;
  // Never silently discard a financial bill or detach its children.
  if (item.entity === "orders" || item.entity === "order_items") return;
  await offlineDb.sync_queue.delete(id);
  await offlineDb.local_rows.delete(item.row_id);
  await refreshCounts();
}
export async function runSync(): Promise<{ synced: number; failed: number }> {
  const storeId = getOfflineStore();
  if (running || !storeId || !isOnlineNow() || isDemoMode() || getStorageModeSync(storeId) === "local") return { synced: 0, failed: 0 };
  running = true;
  let synced = 0, failed = 0;
  try {
    for (const entity of PRIORITY) {
      const items = (await offlineDb.sync_queue.where("entity").equals(entity).toArray()).filter(i => i.store_id === storeId && (i.status === "pending" || i.status === "syncing") && i.next_attempt_at <= Date.now()).sort((a,b) => a.created_at.localeCompare(b.created_at));
      for (const item of items) {
        if (!isOnlineNow() || getOfflineStore() !== storeId || getStorageModeSync(storeId) === "local") break;
        if (item.entity === "order_items" || item.entity === "order_status") {
          const parentId = item.entity === "order_items" ? item.payload.order_id : item.row_id;
          const parent = await offlineDb.sync_queue.filter(i => i.store_id === storeId && i.entity === "orders" && i.row_id === parentId).first();
          if (parent) continue;
        }
        // Preserve chronological updates: a failed earlier patch blocks later patches.
        const prior = await offlineDb.sync_queue.filter(i => i.store_id === storeId && i.row_id === item.row_id && i.created_at < item.created_at).first();
        if (prior) continue;
        try {
          if (item.payload.store_id && item.payload.store_id !== storeId) throw new Error("Store mismatch in saved change");
          const client = sharedBackendClient as any;
          const table = TABLE_FOR_ENTITY[entity];
          if (entity === "cash_register" && item.base_updated_at) {
            const { data, error } = await client.from(table).select("updated_at").eq("store_id", storeId).eq("date", item.payload.date).eq("counter_name", item.payload.counter_name).maybeSingle();
            if (error) throw error;
            if (data?.updated_at && data.updated_at !== item.base_updated_at) {
              await offlineDb.sync_queue.update(item.id, { status: "conflict", last_error: "This cash report changed on another device. Review it before retrying." }); failed++; continue;
            }
          }
          let result;
          if (item.op === "insert") result = await client.from(table).upsert({ ...item.payload, id: item.row_id }, { onConflict: entity === "cash_register" ? "store_id,date,counter_name" : "id" });
          else {
            let query = item.op === "delete" ? client.from(table).delete() : client.from(table).update(item.payload);
            query = query.eq("id", item.row_id);
            if (entity !== "order_items") query = query.eq("store_id", storeId);
            result = await query.select("id");
            if (!result.error && !result.data?.length && item.op !== "delete") throw new Error("Saved row was not found or access was denied");
          }
          if (result.error) throw result.error;
          await offlineDb.sync_queue.delete(item.id);
          const remaining = await offlineDb.sync_queue.filter(i => i.store_id === storeId && i.row_id === item.row_id).first();
          await offlineDb.local_rows.update(item.row_id, { synced: remaining ? 0 : 1 });
          synced++;
        } catch (error) {
          const message = String((error as { message?: string })?.message ?? error);
          const retry = item.retry_count + 1;
          await offlineDb.sync_queue.update(item.id, { retry_count: retry, status: retry >= 6 && !isNetworkError(error) ? "failed" : "pending", next_attempt_at: Date.now() + Math.min(1000 * 2 ** retry, 60000), last_error: message });
          failed++;
          if (isNetworkError(error)) return { synced, failed };
        }
      }
    }
  } finally { running = false; await refreshCounts().catch(() => {}); }
  if (synced) window.dispatchEvent(new Event("salezy-offline-synced"));
  return { synced, failed };
}
export function ensureSyncEngine() {
  if (timer) return;
  unsubscribe = subscribeConnectivity(() => { if (isOnlineNow()) void runSync(); });
  timer = setInterval(() => { void refreshCounts().catch(() => {}); void runSync().catch(() => {}); }, 15000);
  notifyQueueChanged();
}
export function stopSyncEngine() { if (timer) clearInterval(timer); timer = undefined; unsubscribe?.(); unsubscribe = undefined; }
export function notifyQueueChanged() { void refreshCounts().catch(() => {}); void runSync().catch(() => {}); }