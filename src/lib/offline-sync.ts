import { sharedBackendClient as supabase } from "@/lib/shared-backend";
import { getOfflineStore } from "@/lib/offline/session";
import { getStorageModeSync } from "@/lib/storage-mode";
import { getUnsyncedOrders, markOrderSynced, addSyncLog } from "./offline-db";

let isSyncing = false;

export async function syncPendingOrders(): Promise<{ synced: number; failed: number }> {
  if (isSyncing) return { synced: 0, failed: 0 };
  if (!navigator.onLine || !getOfflineStore()) return { synced: 0, failed: 0 };

  isSyncing = true;
  let synced = 0;
  let failed = 0;

  try {
    const pendingOrders = await getUnsyncedOrders();
    if (pendingOrders.length === 0) {
      isSyncing = false;
      return { synced: 0, failed: 0 };
    }

    for (const pending of pendingOrders) {
      try {
        if (pending.storeId !== getOfflineStore() || getStorageModeSync(pending.storeId) === "local") continue;
        const orderData = pending.data;

        if (!orderData.id) throw new Error("Legacy offline bill needs review before synchronization");
        // Insert the order
        const { data: order, error: orderError } = await supabase
          .from("medico_orders")
          .upsert({
            id: orderData.id,
            store_id: pending.storeId,
            order_number: orderData.order_number,
            order_type: orderData.order_type,
            customer_name: orderData.customer_name || null,
            customer_phone: orderData.customer_phone || null,
            subtotal: orderData.subtotal,
            tax_amount: orderData.tax_amount || 0,
            discount_amount: orderData.discount_amount || 0,
            promo_discount: orderData.promo_discount || 0,
            promo_code: orderData.promo_code || null,
            total_amount: orderData.total_amount,
            payment_method: orderData.payment_method || null,
            payment_status: orderData.payment_status || "pending",
            status: orderData.status || "pending",
            special_instructions: orderData.special_instructions || null,
            counter_name: orderData.counter_name || null,
          })
          .select()
          .single();

        if (orderError) throw orderError;

        // Insert order items
        if (orderData.items && orderData.items.length > 0 && order) {
          const orderItems = orderData.items.map((item: any) => ({
            id: item.id,
            order_id: order.id,
            catalog_item_id: item.catalog_item_id || null,
            item_name: item.item_name,
            quantity: item.quantity,
            unit_price: item.unit_price,
            total_price: item.total_price,
            variant_id: item.variant_id || null,
            modifiers: item.modifiers || null,
            special_instructions: item.special_instructions || null,
            ...(item.stock_units != null ? { stock_units: item.stock_units, sell_unit: item.sell_unit ?? null } : {}),
          }));

          const { error: itemsError } = await supabase.from("medico_order_items").upsert(orderItems, { onConflict: "id" });
          if (itemsError) throw itemsError;
        }

        await markOrderSynced(pending.id);
        await addSyncLog("order_sync", `Order ${orderData.order_number} synced successfully`, true);
        synced++;
      } catch (err: any) {
        console.error("Failed to sync order:", pending.id, err);
        await addSyncLog("order_sync", `Failed to sync order: ${err.message}`, false);
        failed++;
      }
    }
  } finally {
    isSyncing = false;
  }

  return { synced, failed };
}

// Auto-sync when coming back online
export function setupAutoSync() {
  window.addEventListener("online", async () => {
    console.log("[Offline Sync] Back online, syncing pending orders...");
    const result = await syncPendingOrders();
    if (result.synced > 0) {
      console.log(`[Offline Sync] Synced ${result.synced} orders`);
    }
    if (result.failed > 0) {
      console.warn(`[Offline Sync] Failed to sync ${result.failed} orders`);
    }
  });
}
