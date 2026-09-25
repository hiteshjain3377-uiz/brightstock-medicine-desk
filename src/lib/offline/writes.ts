/**
 * Counter writes with an offline queue.
 *
 * Every write goes straight to the shared backend when the device is online.
 * When it isn't, the row is kept on the device (localStorage) and replayed as
 * soon as the connection is back, so a counter never loses an entry.
 */
import { supabase } from "@/lib/supabase";
import { isOnlineNow } from "./connectivity";

const TABLE_PREFIX = "SALEzy_";
const QUEUE_KEY = "offline_write_queue_v1";
const PENDING_KEY = "offline_pending_rows_v1";

type QueuedOp =
  | { kind: "insert"; table: string; storeId: string; row: any; label?: string }
  | { kind: "update"; table: string; storeId: string; id: string; patch: any; label?: string }
  | { kind: "delete"; table: string; storeId: string; id: string; label?: string }
  | { kind: "upsert"; table: string; storeId: string; row: any; onConflict: string; label?: string };

export interface WriteResult {
  error: string | null;
  queued: boolean;
  data?: any;
}

const full = (table: string) => `${TABLE_PREFIX}${table}`;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* best-effort */
  }
}

const getQueue = () => readJson<QueuedOp[]>(QUEUE_KEY, []);
const setQueue = (q: QueuedOp[]) => writeJson(QUEUE_KEY, q);

type PendingMap = Record<string, any[]>; // `${storeId}:${table}` -> rows
const pendingKey = (storeId: string, table: string) => `${storeId}:${table}`;
const getPending = () => readJson<PendingMap>(PENDING_KEY, {});
const setPending = (p: PendingMap) => writeJson(PENDING_KEY, p);

function addPendingRow(storeId: string, table: string, row: any) {
  const p = getPending();
  const k = pendingKey(storeId, table);
  p[k] = [...(p[k] || []), row];
  setPending(p);
}

function patchPendingRow(storeId: string, table: string, id: string, patch: any) {
  const p = getPending();
  const k = pendingKey(storeId, table);
  p[k] = (p[k] || []).map((r) => (r.id === id ? { ...r, ...patch } : r));
  setPending(p);
}

function removePendingRow(storeId: string, table: string, id: string) {
  const p = getPending();
  const k = pendingKey(storeId, table);
  p[k] = (p[k] || []).filter((r) => r.id !== id);
  setPending(p);
}

/** Rows saved on this device that haven't reached the backend yet. */
export async function getUnsyncedRows(storeId: string, table: string): Promise<any[]> {
  return getPending()[pendingKey(storeId, table)] || [];
}

const localId = () => `local_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;

export async function insertRow(
  storeId: string,
  table: string,
  row: any,
  label?: string,
): Promise<WriteResult> {
  if (!isOnlineNow()) {
    const local = { id: localId(), ...row, _pending: true };
    addPendingRow(storeId, table, local);
    setQueue([...getQueue(), { kind: "insert", table, storeId, row: local, label }]);
    return { error: null, queued: true, data: local };
  }
  const { data, error } = await (supabase as any).from(full(table)).insert(row).select().maybeSingle();
  return { error: error?.message ?? null, queued: false, data };
}

export async function updateRow(
  storeId: string,
  table: string,
  id: string,
  patch: any,
  opts?: { label?: string },
): Promise<WriteResult> {
  if (!isOnlineNow() || String(id).startsWith("local_")) {
    patchPendingRow(storeId, table, id, patch);
    setQueue([...getQueue(), { kind: "update", table, storeId, id, patch, label: opts?.label }]);
    return { error: null, queued: true };
  }
  const { error } = await (supabase as any).from(full(table)).update(patch).eq("id", id);
  return { error: error?.message ?? null, queued: false };
}

export async function deleteRow(
  storeId: string,
  table: string,
  id: string,
  label?: string,
): Promise<WriteResult> {
  if (String(id).startsWith("local_")) {
    removePendingRow(storeId, table, id);
    setQueue(getQueue().filter((op: any) => !(op.row?.id === id || op.id === id)));
    return { error: null, queued: true };
  }
  if (!isOnlineNow()) {
    setQueue([...getQueue(), { kind: "delete", table, storeId, id, label }]);
    return { error: null, queued: true };
  }
  const { error } = await (supabase as any).from(full(table)).delete().eq("id", id);
  return { error: error?.message ?? null, queued: false };
}

/** Cash register rows are unique per store + date + counter. */
export async function upsertCashRegister(
  storeId: string,
  row: any,
  _updatedAt?: string | null,
  label?: string,
): Promise<WriteResult> {
  const onConflict = "store_id,date,counter_name";
  if (!isOnlineNow()) {
    setQueue([...getQueue(), { kind: "upsert", table: "salezy_cash_register", storeId, row, onConflict, label }]);
    return { error: null, queued: true };
  }
  const { data, error } = await (supabase as any)
    .from(full("cash_register"))
    .upsert(row, { onConflict })
    .select()
    .maybeSingle();
  return { error: error?.message ?? null, queued: false, data };
}

/** Replay everything saved on this device. Safe to call repeatedly. */
export async function flushOfflineWrites(): Promise<{ synced: number; failed: number }> {
  if (!isOnlineNow()) return { synced: 0, failed: 0 };
  const queue = getQueue();
  if (queue.length === 0) return { synced: 0, failed: 0 };

  const remaining: QueuedOp[] = [];
  let synced = 0;
  let failed = 0;

  for (const op of queue) {
    try {
      let error: any = null;
      if (op.kind === "insert") {
        const { id, _pending, ...rest } = op.row || {};
        ({ error } = await (supabase as any).from(full(op.table)).insert(rest));
        if (!error) removePendingRow(op.storeId, op.table, id);
      } else if (op.kind === "update") {
        ({ error } = await (supabase as any).from(full(op.table)).update(op.patch).eq("id", op.id));
      } else if (op.kind === "delete") {
        ({ error } = await (supabase as any).from(full(op.table)).delete().eq("id", op.id));
      } else {
        ({ error } = await (supabase as any)
          .from(full(op.table))
          .upsert(op.row, { onConflict: op.onConflict }));
      }
      if (error) {
        failed += 1;
        remaining.push(op);
      } else {
        synced += 1;
      }
    } catch {
      failed += 1;
      remaining.push(op);
    }
  }

  setQueue(remaining);
  return { synced, failed };
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    void flushOfflineWrites();
  });
}
