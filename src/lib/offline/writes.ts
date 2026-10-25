/** Durable cloud-offline writes; Local plans continue using their own adapter. */
import { supabase } from "@/lib/supabase";
import { localFrom, isLocalRoutable } from "@/lib/local-supabase";
import { getStorageModeSync } from "@/lib/storage-mode";
import { isDemoMode } from "@/lib/demo-supabase";
import { offlineDb, newId, type SyncEntity, type SyncQueueItem } from "./db";
import { TABLE_FOR_ENTITY, notifyQueueChanged, runSync } from "./sync-engine";
import { isOnlineNow, isNetworkError } from "./connectivity";

export interface WriteResult { error: string | null; queued: boolean; data?: any }
const entityFor = (name: string): SyncEntity => {
  if (name in TABLE_FOR_ENTITY) return name as SyncEntity;
  throw new Error(`Offline saving is not supported for ${name}`);
};
function clientFor(storeId: string, table: string): any {
  if (!isDemoMode() && getStorageModeSync(storeId) === "local" && isLocalRoutable(table)) return localFrom(storeId, table);
  return (supabase as any).from(table);
}
const deviceOnly = (storeId: string) => isDemoMode() || getStorageModeSync(storeId) === "local";
const message = (e: unknown) => String((e as { message?: string })?.message ?? e);

async function queue(storeId: string, entity: SyncEntity, op: SyncQueueItem["op"], id: string, payload: any, label?: string, base?: string | null): Promise<WriteResult> {
  try {
    const now = new Date().toISOString();
    await offlineDb.transaction("rw", offlineDb.sync_queue, offlineDb.local_rows, async () => {
      const previous = await offlineDb.local_rows.get(id);
      await offlineDb.local_rows.put({ id, store_id: storeId, entity: entity === "order_status" ? "orders" : entity, data: { ...previous?.data, ...payload, id }, created_at: previous?.created_at ?? now, synced: 0 });
      await offlineDb.sync_queue.add({ id: newId(), store_id: storeId, entity, op, row_id: id, payload, label, base_updated_at: base, created_at: now, status: "pending", retry_count: 0, next_attempt_at: 0 });
    });
    notifyQueueChanged();
    return { error: null, queued: true, data: { ...payload, id } };
  } catch (error) { return { error: `Cannot save on this device: ${message(error)}`, queued: false }; }
}
export async function getUnsyncedRows(storeId: string, table: string): Promise<any[]> {
  try {
    const entity = entityFor(table);
    return (await offlineDb.local_rows.where("store_id").equals(storeId).toArray()).filter(r => r.entity === entity && !r.synced).map(r => r.data);
  } catch { return []; }
}
export async function insertRow(storeId: string, table: string, row: any, label?: string): Promise<WriteResult> {
  const entity = entityFor(table), id = row.id ?? newId();
  const payload = { ...row, id, ...(table !== "order_items" ? { store_id: storeId } : {}) };
  if (!deviceOnly(storeId) && !isOnlineNow()) return queue(storeId, entity, "insert", id, payload, label);
  try {
    const { data, error } = await clientFor(storeId, TABLE_FOR_ENTITY[entity]).insert(payload).select().maybeSingle();
    if (error && !deviceOnly(storeId) && isNetworkError(error)) return queue(storeId, entity, "insert", id, payload, label);
    return { data, error: error?.message ?? null, queued: false };
  } catch (error) {
    if (!deviceOnly(storeId) && isNetworkError(error)) return queue(storeId, entity, "insert", id, payload, label);
    return { error: message(error), queued: false };
  }
}
export async function insertRows(storeId: string, table: string, rows: any[], label?: string): Promise<WriteResult> {
  if (!rows.length) return { error: null, queued: false, data: [] };
  const entity = entityFor(table);
  const payload = rows.map(r => ({ ...r, id: r.id ?? newId() }));
  // Persist the entire child group before reporting success, even if the order is
  // already online. UUID upserts make a lost response safe to retry.
  if (!deviceOnly(storeId) && !isOnlineNow()) {
    try {
      await offlineDb.transaction("rw", offlineDb.sync_queue, offlineDb.local_rows, async () => {
        for (const row of payload) {
          const now = new Date().toISOString();
          await offlineDb.local_rows.put({ id: row.id, store_id: storeId, entity, data: row, created_at: now, synced: 0 });
          await offlineDb.sync_queue.add({ id: newId(), store_id: storeId, entity, op: "insert", row_id: row.id, payload: row, created_at: now, status: "pending", retry_count: 0, next_attempt_at: 0, label });
        }
      });
      notifyQueueChanged(); return { error: null, queued: true, data: payload };
    } catch (error) { return { error: message(error), queued: false }; }
  }
  try {
    const { error } = await clientFor(storeId, TABLE_FOR_ENTITY[entity]).upsert(payload, { onConflict: "id" });
    if (error && !deviceOnly(storeId) && isNetworkError(error)) {
      for (const row of payload) { const res = await queue(storeId, entity, "insert", row.id, row, label); if (res.error) return res; }
      return { error: null, queued: true, data: payload };
    }
    return { error: error?.message ?? null, queued: false, data: payload };
  } catch (error) {
    if (!deviceOnly(storeId) && isNetworkError(error)) {
      for (const row of payload) {
        const saved = await queue(storeId, entity, "insert", row.id, row, label);
        if (saved.error) return saved;
      }
      return { error: null, queued: true, data: payload };
    }
    return { error: message(error), queued: false };
  }
}
export async function updateRow(storeId: string, table: string, id: string, patch: any, opts?: { label?: string }): Promise<WriteResult> {
  const entity = entityFor(table);
  const pending = await offlineDb.local_rows.get(id).catch(() => undefined);
  if (!deviceOnly(storeId) && (!isOnlineNow() || pending?.synced === 0)) return queue(storeId, entity, "update", id, patch, opts?.label);
  try {
    const { error } = await clientFor(storeId, TABLE_FOR_ENTITY[entity]).update(patch).eq("id", id);
    if (error && !deviceOnly(storeId) && isNetworkError(error)) return queue(storeId, entity, "update", id, patch, opts?.label);
    return { error: error?.message ?? null, queued: false };
  } catch (error) { return { error: message(error), queued: false }; }
}
export async function deleteRow(storeId: string, table: string, id: string, label?: string): Promise<WriteResult> {
  const entity = entityFor(table);
  const insert = await offlineDb.sync_queue.filter(i => i.store_id === storeId && i.row_id === id && i.op === "insert").first();
  if (insert) {
    await offlineDb.transaction("rw", offlineDb.sync_queue, offlineDb.local_rows, async () => {
      await offlineDb.sync_queue.filter(i => i.store_id === storeId && i.row_id === id).delete();
      await offlineDb.local_rows.delete(id);
    });
    notifyQueueChanged(); return { error: null, queued: true };
  }
  if (!deviceOnly(storeId) && !isOnlineNow()) return queue(storeId, entity, "delete", id, {}, label);
  const { error } = await clientFor(storeId, TABLE_FOR_ENTITY[entity]).delete().eq("id", id);
  return { error: error?.message ?? null, queued: false };
}
export async function upsertCashRegister(storeId: string, row: any, updatedAt?: string | null, label?: string): Promise<WriteResult> {
  const payload = { ...row, id: row.id ?? newId(), store_id: storeId };
  if (!deviceOnly(storeId) && !isOnlineNow()) return queue(storeId, "cash_register", "insert", payload.id, payload, label, updatedAt);
  const { data, error } = await clientFor(storeId, TABLE_FOR_ENTITY.cash_register).upsert(payload, { onConflict: "store_id,date,counter_name" }).select().maybeSingle();
  if (error && !deviceOnly(storeId) && isNetworkError(error)) return queue(storeId, "cash_register", "insert", payload.id, payload, label, updatedAt);
  return { data, error: error?.message ?? null, queued: false };
}
export const flushOfflineWrites = runSync;
