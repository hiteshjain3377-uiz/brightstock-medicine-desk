import { supabase } from "./supabase";
import { supabase as cloud } from "@/integrations/supabase/client";
import { isDemoMode } from "./demo-supabase";
import { getStorageModeSync } from "./storage-mode";
import { resolveOrderStaffToken } from "./order-staff-session";
import { batchesFromRow, batchTotal, type MedicineBatch } from "./medicine-batches";
import { recordDemoStockMovement } from "./medicine-stock-service";

export interface BatchRemoval { item_id: string; batch_id: string; quantity: number }
export function batchUnitCost(cost: number | null | undefined, unitsPerPack: number | null | undefined): number | null {
  return cost == null ? null : Number(cost) / Math.max(1, Number(unitsPerPack) || 1);
}
export function removeBatchQuantity(batches: MedicineBatch[], id: string, quantity: number) {
  const batch = batches.find(b => b.id === id);
  if (!batch || !Number.isInteger(quantity) || quantity <= 0 || quantity > batch.qty) throw new Error("Quantity must be a whole number within the remaining batch stock.");
  return batches.map(b => b.id === id ? { ...b, qty: b.qty - quantity } : b);
}
export async function stockOutBatches(storeId: string, removals: BatchRemoval[], reason: string, note: string, supplier: string) {
  if (!reason.trim()) throw new Error("A reason is required.");
  if (!removals.length) throw new Error("Select at least one batch.");
  if (reason === "Return" && !supplier.trim()) throw new Error("Supplier name is required for a purchase return.");
  if (!isDemoMode()) {
    if (getStorageModeSync(storeId) === "local") throw new Error("Verified batch stock-out is unavailable for Local stores. No device data has been sent.");
    if (!navigator.onLine) throw new Error("Reconnect before adjusting batch stock.");
    const staff_token = await resolveOrderStaffToken(storeId, "admin");
    const { data, error } = await cloud.functions.invoke("medico-batch-stock-out", { body: { store_id: storeId, staff_token, removals, reason, note, supplier } });
    if (error) { let message = error.message; try { message = (await (error as any).context?.json())?.error || message; } catch { /* no body */ } throw new Error(message); }
    if (data?.error) throw new Error(data.error);
    return;
  }
  // Demo-only simulation: no real authorization or outbound requests.
  const debitNote = `DN-${new Date().toISOString().slice(0,10).replace(/-/g,"")}-${crypto.randomUUID().slice(0,8)}`;
  const plans = [];
  const plannedItems = new Map<string, any>();
  for (const r of removals) {
    const { data: saved } = await supabase.from("medico_catalog_items").select("*").eq("store_id", storeId).eq("id", r.item_id).single();
    const item = plannedItems.get(r.item_id) || saved;
    if (!item) throw new Error("Medicine not found.");
    const batches = batchesFromRow(item);
    const batch = batches.find(b => b.id === r.batch_id);
    const next = removeBatchQuantity(batches, r.batch_id, r.quantity);
    plans.push({ r, item: { ...item }, batch, next });
    plannedItems.set(r.item_id, { ...item, medicine_batches: next, stock: batchTotal(next) });
  }
  for (const { r, item, batch, next } of plans) {
    const stock = batchTotal(next);
    const unitCost = batchUnitCost(batch?.purchase_rate ?? (item as any).cost_price, batch?.price_units ?? (item as any).units_per_pack);
    const { error } = await supabase.from("medico_catalog_items").update({ medicine_batches: next, stock, is_available: stock > 0 && item.is_available } as never).eq("store_id", storeId).eq("id", item.id);
    if (error) throw error;
    recordDemoStockMovement({ id: crypto.randomUUID(), store_id: storeId, catalog_item_id: item.id, item_name: item.name, batch_id: r.batch_id, batch_number: batch?.batch_number || "", movement_type: "stock-out", quantity: -r.quantity, stock_before: item.stock, stock_after: stock, reason, performed_by: "Demo Admin", created_at: new Date().toISOString() });
    await supabase.from("medico_inventory_stock_outs").insert({ id: crypto.randomUUID(), store_id: storeId, catalog_item_id: item.id, item_name: item.name, quantity: r.quantity, reason, note: note || null, performed_by: "Store Admin", stock_before: item.stock, stock_after: stock, unit_price: batchUnitCost(item.price, (item as any).units_per_pack), unit_cost: unitCost, batch_id: r.batch_id, batch_number: batch?.batch_number, expiry_date: batch?.expiry_date, supplier_name: supplier || null, return_type: reason === "Return" ? "supplier" : null, refund_amount: reason === "Return" && unitCost != null ? r.quantity * unitCost : null, refund_status: reason === "Return" ? "Pending" : null, debit_note_number: reason === "Return" ? debitNote : null, created_at: new Date().toISOString() } as never);
  }
}