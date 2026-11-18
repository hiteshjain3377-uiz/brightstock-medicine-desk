/** Batch-level stock and expiry for medicines. Quantities are whole BASE units (tablets, bottles...). */
import { daysUntilExpiry } from "./inventory-expiry";

export const BATCH_EXPIRY_ALERT_DAYS = 90;

export interface MedicineBatch { id: string; batch_number: string; expiry_date: string | null; qty: number; manufacture_date?: string | null; mrp?: number; price_units?: number; purchase_rate?: number | null; supplier?: string | null; status?: "active" | "quarantined" | "written-off"; quarantined?: boolean; is_quarantined?: boolean; [key: string]: unknown }

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `b-${Date.now()}-${Math.random().toString(36).slice(2)}`);
export const emptyBatch = (): MedicineBatch => ({ id: newId(), batch_number: "", expiry_date: null, qty: 0 });

/** Reads saved batches; invalid entries are dropped and quantities floored to whole units. */
export function batchesFromRow(row: Record<string, any> | null | undefined): MedicineBatch[] {
  const raw = row?.medicine_batches;
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : [];
  const batches = (Array.isArray(list) ? list : []).filter(b => b && typeof b === "object").map((b: any) => ({
    ...b,
    id: String(b.id || newId()),
    batch_number: String(b.batch_number ?? "").trim(),
    expiry_date: b.expiry_date ? String(b.expiry_date).slice(0, 10) : null,
    qty: Math.max(0, Math.floor(Number(b.qty) || 0)),
  }));
  if (batches.length || !row?.expiry_date) return batches;
  return [{ id: `item:${row.id}`, batch_number: String(row.batch_number || "").trim(), expiry_date: String(row.expiry_date).slice(0, 10), qty: Math.max(0, Math.floor(Number(row.stock) || 0)) }];
}

/** Batches worth saving: a batch number, an expiry date or some stock. */
export const cleanBatches = (list: MedicineBatch[]) =>
  list.map(b => ({ ...b, batch_number: b.batch_number.trim(), qty: Math.max(0, Math.floor(Number(b.qty) || 0)) }))
    .filter(b => b.batch_number || b.expiry_date || b.qty > 0);

export const batchTotal = (list: MedicineBatch[]) => list.reduce((s, b) => s + Math.max(0, Math.floor(b.qty)), 0);

const expiryKey = (b: MedicineBatch) => b.expiry_date ?? "9999-12-31";

/** First-expiry-first-out order (undated batches last). */
export const sortFefo = (list: MedicineBatch[]) => [...list].sort((a, b) => expiryKey(a).localeCompare(expiryKey(b)) || a.id.localeCompare(b.id));
export const isActiveBatch = (b: MedicineBatch) => !b.quarantined && !b.is_quarantined && (!b.status || b.status === "active");

/** Earliest expiry among batches that still hold stock. */
export function earliestStockedExpiry(list: MedicineBatch[]): string | null {
  return sortFefo(list.filter(b => b.qty > 0 && b.expiry_date))[0]?.expiry_date ?? null;
}

export interface BatchAllocation { batch_id: string; batch_number: string; expiry_date: string | null; qty: number }

/**
 * Takes `units` from batches, earliest expiry first. Expired batches are skipped unless allowExpired.
 * Returns the updated batches, allocations and any shortfall (units not covered by batches).
 */
export function allocateFefo(list: MedicineBatch[], units: number, allowExpired = false) {
  let left = Math.max(0, Math.floor(units));
  const allocations: BatchAllocation[] = [];
  const next = list.map(b => ({ ...b }));
  for (const b of sortFefo(next)) {
    if (!left) break;
    if (!isActiveBatch(b)) continue;
    const d = daysUntilExpiry(b.expiry_date);
    if (!allowExpired && d !== null && d < 0) continue;
    const take = Math.min(b.qty, left);
    if (take <= 0) continue;
    const row = next.find(x => x.id === b.id);
    if (!row) continue;
    row.qty -= take; left -= take;
    allocations.push({ batch_id: b.id, batch_number: b.batch_number, expiry_date: b.expiry_date, qty: take });
  }
  return { batches: next, allocations, shortfall: left };
}

/** Sellable (unexpired) units across batches. */
export const sellableBatchUnits = (list: MedicineBatch[]) =>
  list.reduce((s, b) => { const d = daysUntilExpiry(b.expiry_date); return !isActiveBatch(b) || (d !== null && d < 0) ? s : s + b.qty; }, 0);

export interface BatchAlert { itemId: string; batchId: string; name: string; batch_number: string; expiry_date: string; qty: number; days: number }

/** Stocked batches expiring within `days` (default 90) or already expired, soonest first. */
export function batchExpiryAlerts(items: { id: string; name: string; medicine_batches?: unknown; stock?: number | null; batch_number?: string | null; expiry_date?: string | null }[], days = BATCH_EXPIRY_ALERT_DAYS): BatchAlert[] {
  const out: BatchAlert[] = [];
  for (const it of items) for (const b of batchesFromRow(it as any)) {
    const d = daysUntilExpiry(b.expiry_date);
    if (d === null || !b.expiry_date || b.qty <= 0 || d > days) continue;
    out.push({ itemId: it.id, batchId: b.id, name: it.name, batch_number: b.batch_number || "—", expiry_date: b.expiry_date, qty: b.qty, days: d });
  }
  return out.sort((a, b) => a.days - b.days);
}

/** Catalog columns derived from batches: total stock, earliest expiry and the soonest batch number. */
export function batchPayload(list: MedicineBatch[]) {
  const clean = cleanBatches(list);
  const first = sortFefo(clean.filter(b => b.qty > 0))[0];
  return {
    medicine_batches: clean,
    stock: batchTotal(clean),
    expiry_date: earliestStockedExpiry(clean),
    batch_number: first?.batch_number || null,
  };
}
