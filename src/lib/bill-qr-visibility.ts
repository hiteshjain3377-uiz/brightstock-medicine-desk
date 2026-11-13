/**
 * Store-level toggle for showing the UPI payment QR on bills.
 * Source of truth: medico_stores.bill_qr_enabled (shared across devices).
 * A per-store localStorage mirror (+ the "active" value) keeps printing
 * synchronous and working offline. Default ON.
 */
import { supabase } from "@/lib/supabase";

const ACTIVE_KEY = "salezy:bill_qr_enabled";
const storeKey = (storeId: string) => `salezy:bill_qr_enabled:${storeId}`;

function writeLocal(storeId: string | undefined, enabled: boolean) {
  try {
    const v = enabled ? "1" : "0";
    localStorage.setItem(ACTIVE_KEY, v);
    if (storeId) localStorage.setItem(storeKey(storeId), v);
  } catch {
    /* no-op */
  }
}

export function isBillQrEnabled(storeId?: string): boolean {
  try {
    const v = (storeId && localStorage.getItem(storeKey(storeId))) ?? localStorage.getItem(ACTIVE_KEY);
    return v !== "0";
  } catch {
    return true;
  }
}

/** Load the store's saved value from the backend and mirror it locally. */
export async function syncBillQrFromDb(storeId: string): Promise<boolean> {
  // Make this store's cached value the active one right away.
  writeLocal(storeId, isBillQrEnabled(storeId));
  try {
    const { data } = await (supabase as any)
      .from("medico_stores")
      .select("bill_qr_enabled")
      .eq("id", storeId)
      .maybeSingle();
    if (data && "bill_qr_enabled" in data) {
      const on = (data as any).bill_qr_enabled !== false;
      writeLocal(storeId, on);
      return on;
    }
  } catch {
    /* offline or column not migrated yet */
  }
  return isBillQrEnabled(storeId);
}

/** Save the store's value to the backend (and locally). Returns false if the save failed. */
export async function setBillQrEnabled(storeId: string, enabled: boolean): Promise<boolean> {
  writeLocal(storeId, enabled);
  try {
    const { error } = await (supabase as any)
      .from("medico_stores")
      .update({ bill_qr_enabled: enabled })
      .eq("id", storeId);
    return !error;
  } catch {
    return false;
  }
}
