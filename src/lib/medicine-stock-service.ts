import { supabase } from "./supabase";
import { supabase as cloud } from "@/integrations/supabase/client";
import { isDemoMode } from "./demo-supabase";
import { getStorageModeSync } from "./storage-mode";
import { resolveOrderStaffToken } from "./order-staff-session";
import { planStockReceipt, type StockReceipt } from "./medicine-restock";
import { getUnsyncedRows } from "./offline/writes";
import { ensureLocalStore } from "@/data/indexeddb/db";

export interface StockMovement {
  id: string; store_id: string; catalog_item_id: string; item_name: string; batch_id: string;
  batch_number: string; movement_type: string; quantity: number; stock_before: number;
  stock_after: number; mrp?: number; purchase_rate?: number | null; supplier?: string | null;
  reason?: string | null; performed_by: string; created_at: string;
}
const demoHistory = new Map<string, StockMovement[]>();
function demoMovements(storeId: string): StockMovement[] { return [...(demoHistory.get(storeId) ?? [])]; }
export function recordDemoStockMovement(movement: StockMovement) {
  if (!isDemoMode()) return;
  const rows = demoMovements(movement.store_id);
  if (!rows.some(r => r.id === movement.id)) demoHistory.set(movement.store_id, [...rows, movement]);
}
export async function receiveMedicineStock(storeId: string, itemId: string, receipt: StockReceipt) {
  if (isDemoMode()) {
    const saved = demoMovements(storeId);
    if (saved.some(m => m.id === receipt.request_id)) return;
    const { data: item, error } = await supabase.from("medico_catalog_items").select("*").eq("store_id", storeId).eq("id", itemId).single();
    if (error || !item) throw new Error("Medicine could not be loaded.");
    const before = Number(item.stock) || 0;
    const p = planStockReceipt(item as any, receipt);
    if (p.conflict || !p.payload || !p.batch) throw new Error(p.conflict || "Could not prepare stock.");
    const { error: writeError } = await supabase.from("medico_catalog_items").update(p.payload as never).eq("store_id", storeId).eq("id", itemId);
    if (writeError) throw writeError;
    saved.push({ id: receipt.request_id, store_id: storeId, catalog_item_id: itemId, item_name: item.name, batch_id: p.batch.id, batch_number: p.batch.batch_number, movement_type: "purchase", quantity: receipt.quantity, stock_before: before, stock_after: p.payload.stock, mrp: receipt.mrp, purchase_rate: receipt.purchase_rate, supplier: receipt.supplier, performed_by: "Demo Admin", created_at: new Date().toISOString() });
    demoHistory.set(storeId, saved);
    return;
  }
  if (getStorageModeSync(storeId) === "local") {
    const db = await ensureLocalStore(storeId, "inventory_movements", ["catalog_items", "inventory_movements"]);
    const tx = db.transaction(["catalog_items", "inventory_movements"], "readwrite");
    try {
      if (await tx.objectStore("inventory_movements").get(receipt.request_id)) { await tx.done; return; }
      const item = await tx.objectStore("catalog_items").get(itemId) as Record<string, any> | undefined;
      if (!item || item.store_id !== storeId) throw new Error("Medicine not found on this device.");
      const p = planStockReceipt(item, receipt);
      if (p.conflict || !p.payload || !p.batch) throw new Error(p.conflict || "Stock could not be prepared.");
      await tx.objectStore("catalog_items").put({ ...item, ...p.payload, updated_at: new Date().toISOString() });
      await tx.objectStore("inventory_movements").put({ id: receipt.request_id, store_id: storeId, catalog_item_id: itemId, item_name: item.name, batch_id: p.batch.id, batch_number: p.batch.batch_number, movement_type: "purchase", quantity: receipt.quantity, stock_before: item.stock, stock_after: p.payload.stock, mrp: receipt.mrp, purchase_rate: receipt.purchase_rate, supplier: receipt.supplier, performed_by: "Local Admin", created_at: new Date().toISOString() });
      await tx.done;
    } catch (error) { try { tx.abort(); } catch { /* already aborted */ } await tx.done.catch(() => {}); throw error; }
    return;
  }
  if (!navigator.onLine) throw new Error("Reconnect before adding stock.");
  const pending = await getUnsyncedRows(storeId, "catalog_items");
  if (pending.some(p => p.id === itemId)) throw new Error("Sync this medicine's pending changes before adding stock.");
  const staff_token = await resolveOrderStaffToken(storeId, "admin");
  const { data, error } = await cloud.functions.invoke("medico-receive-stock", { body: { store_id: storeId, item_id: itemId, staff_token, receipt } });
  if (error) {
    let message = "Stock was not confirmed. The connected store may need the restocking update.";
    try { message = (await (error as any).context?.json())?.error || message; } catch { /* keep safe message */ }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
}
export async function readStockMovements(storeId: string): Promise<StockMovement[]> {
  if (isDemoMode()) return demoMovements(storeId).reverse();
  if (getStorageModeSync(storeId) === "local") {
    const db = await ensureLocalStore(storeId, "inventory_movements", ["catalog_items", "inventory_movements"]);
    return ((await db.getAll("inventory_movements")) as StockMovement[]).filter(m => m.store_id === storeId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  const staff_token = await resolveOrderStaffToken(storeId, "admin");
  const { data, error } = await cloud.functions.invoke("medico-receive-stock", { body: { store_id: storeId, staff_token, action: "history" } });
  if (error || data?.error) throw new Error("Stock movements need the connected store update and a verified admin session.");
  return data?.movements || [];
}