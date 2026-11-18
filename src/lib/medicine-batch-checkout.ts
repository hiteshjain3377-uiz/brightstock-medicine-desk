import { supabase as cloud } from "@/integrations/supabase/client";
import { resolveOrderStaffToken } from "./order-staff-session";
import { isDemoMode } from "./demo-supabase";
import { getStorageModeSync } from "./storage-mode";
import { supabase } from "./supabase";
import { ensureLocalStore } from "@/data/indexeddb/db";
import { batchesFromRow, batchPayload } from "./medicine-batches";
import { recordDemoStockMovement } from "./medicine-stock-service";
import { validateSavedBatchAllocation } from "./medicine-batch-allocation";

export async function commitBatchBill(storeId: string, order: Record<string, any>, lines: Record<string, any>[], counterName?: string | null) {
  if (isDemoMode()) {
    // All validation first; in-memory demo transport does not contact the host.
    const plans = new Map<string, Record<string, any>>();
    for (const line of lines) {
      if (!line.batch_allocations?.length) continue;
      let item = plans.get(line.catalog_item_id);
      if (!item) { const { data } = await supabase.from("medico_catalog_items").select("*").eq("store_id", storeId).eq("id", line.catalog_item_id).single(); if (!data) throw new Error("Medicine missing."); item = { ...data }; }
      const batches = batchesFromRow(item);
      for (const a of line.batch_allocations) {
        const b = batches.find(b => b.id === a.batch_id);
        const error = validateSavedBatchAllocation({ ...item, medicine_batches: batches }, a);
        if (error || !b) throw new Error(error || "Batch is missing.");
        recordDemoStockMovement({ id: `${line.id}:${b.id}`, store_id: storeId, catalog_item_id: item.id, item_name: item.name, batch_id: b.id, batch_number: b.batch_number, movement_type: "sale", quantity: -a.qty, stock_before: item.stock, stock_after: item.stock - a.qty, mrp: b.mrp, performed_by: "Demo Admin", created_at: new Date().toISOString() });
        b.qty -= a.qty;
      }
      plans.set(line.catalog_item_id, { ...item, ...batchPayload(batches) });
    }
    await supabase.from("medico_orders").insert({ ...order, batch_commit: true } as never);
    await supabase.from("medico_order_items").insert(lines as never);
    for (const [id, item] of plans) await supabase.from("medico_catalog_items").update({ medicine_batches: item.medicine_batches, stock: item.stock } as never).eq("store_id", storeId).eq("id", id);
    return;
  }
  if (getStorageModeSync(storeId) === "local") {
    const db = await ensureLocalStore(storeId, "orders", ["orders", "order_items", "catalog_items", "inventory_movements"]);
    const tx = db.transaction(["orders", "order_items", "catalog_items", "inventory_movements"], "readwrite");
    try {
      if (await tx.objectStore("orders").get(order.id)) { await tx.done; return; }
      for (const line of lines) {
        if (!line.batch_allocations?.length) { if (line.catalog_item_id) throw new Error("Mixed legacy and batch stock requires a separate bill on Local mode."); await tx.objectStore("order_items").put(line); continue; }
        const item = await tx.objectStore("catalog_items").get(line.catalog_item_id) as Record<string, any> | undefined;
        if (!item || item.store_id !== storeId) throw new Error("Medicine missing on this device.");
        const batches = batchesFromRow(item); let taken = 0;
        for (const a of line.batch_allocations) { const b = batches.find(b => b.id === a.batch_id); const error = validateSavedBatchAllocation({ ...item, medicine_batches: batches }, a); if (error || !b) throw new Error(error || "Batch missing."); b.qty -= a.qty; taken += a.qty; await tx.objectStore("inventory_movements").put({ id: `${line.id}:${b.id}`, store_id: storeId, catalog_item_id: item.id, item_name: item.name, batch_id: b.id, batch_number: b.batch_number, movement_type: "sale", quantity: -a.qty, stock_before: item.stock, stock_after: item.stock - taken, performed_by: "Local Admin", created_at: new Date().toISOString() }); }
        await tx.objectStore("catalog_items").put({ ...item, ...batchPayload(batches) }); await tx.objectStore("order_items").put(line);
      }
      await tx.objectStore("orders").put({ ...order, batch_commit: true }); await tx.done;
    } catch (e) { try { tx.abort(); } catch { /* already aborted */ } await tx.done.catch(() => {}); throw e; }
    return;
  }
  if (!navigator.onLine) throw new Error("Connect before confirming a batch-priced bill; the cart has been kept.");
  const mode = counterName ? "counter" : "admin";
  const staff_token = await resolveOrderStaffToken(storeId, mode, counterName ?? undefined);
  const { data, error } = await cloud.functions.invoke("medico-batch-checkout", { body: { store_id: storeId, counter_name: counterName || null, staff_token, order, lines } });
  if (error) { let message = "Batch checkout needs the connected-store update. Your cart has been kept."; try { message = (await (error as any).context?.json())?.error || message; } catch { /* safe default */ } throw new Error(message); }
  if (data?.error) throw new Error(data.error);
}