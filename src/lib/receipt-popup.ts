/**
 * Store-level toggle for the "Order Receipt" pop-up after a POS order.
 * Source of truth: medico_stores.receipt_popup_enabled (shared across devices),
 * mirrored per store in localStorage for instant/offline use. Default ON.
 * Turning it off only skips the pop-up — orders are still saved normally.
 */
import { supabase } from "@/lib/supabase";

const storeKey = (storeId: string) => `salezy:receipt_popup_enabled:${storeId}`;

function writeLocal(storeId: string, enabled: boolean) {
  try { localStorage.setItem(storeKey(storeId), enabled ? "1" : "0"); } catch { /* no-op */ }
}

export function isReceiptPopupEnabled(storeId: string): boolean {
  try { return localStorage.getItem(storeKey(storeId)) !== "0"; } catch { return true; }
}

export async function syncReceiptPopupFromDb(storeId: string): Promise<boolean> {
  try {
    const { data } = await (supabase as any)
      .from("medico_stores")
      .select("receipt_popup_enabled")
      .eq("id", storeId)
      .maybeSingle();
    if (data && "receipt_popup_enabled" in data) {
      const on = (data as any).receipt_popup_enabled !== false;
      writeLocal(storeId, on);
      return on;
    }
  } catch { /* offline or column not migrated yet */ }
  return isReceiptPopupEnabled(storeId);
}

export async function setReceiptPopupEnabled(storeId: string, enabled: boolean): Promise<boolean> {
  writeLocal(storeId, enabled);
  try {
    const { error } = await (supabase as any)
      .from("medico_stores")
      .update({ receipt_popup_enabled: enabled })
      .eq("id", storeId);
    return !error;
  } catch {
    return false;
  }
}
