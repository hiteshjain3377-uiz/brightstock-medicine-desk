import { supabase } from "@/lib/supabase";
import { isOnlineNow } from "@/lib/offline/connectivity";
import { getStorageModeSync } from "@/lib/storage-mode";
import { isDemoMode } from "@/lib/demo-supabase";

export const ORDER_PAYMENT_MODES = ["cash", "upi", "card"] as const;
export type OrderPaymentMode = typeof ORDER_PAYMENT_MODES[number];
export interface PaymentModeOrder {
  id: string;
  payment_breakdown?: unknown;
  payment_method: string | null;
  payment_status: string;
  status: string;
}
export function canChangeOrderPaymentMode(order: PaymentModeOrder): boolean {
  // A split bill keeps its Cash/UPI/Card amounts; relabelling it would invalidate them.
  return !order.payment_breakdown && ORDER_PAYMENT_MODES.includes(order.payment_method?.toLowerCase() as OrderPaymentMode)
    && ["paid", "partial", "completed"].includes(order.payment_status)
    && !["deleted", "rejected", "cancelled"].includes(order.status);
}

export async function changeOrderPaymentMode(storeId: string, order: PaymentModeOrder, mode: OrderPaymentMode) {
  if (!canChangeOrderPaymentMode(order) || !ORDER_PAYMENT_MODES.includes(mode)) {
    throw new Error("This order’s payment mode cannot be changed.");
  }
  if (!isOnlineNow() && !isDemoMode() && getStorageModeSync(storeId) !== "local") {
    throw new Error("Connect to the internet to change the payment mode.");
  }
  const { data, error } = await supabase.from("medico_orders")
    .update({ payment_method: mode })
    .eq("store_id", storeId).eq("id", order.id)
    .eq("payment_method", order.payment_method)
    .eq("payment_status", order.payment_status).eq("status", order.status)
    .select("id,payment_method").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("The order changed or is no longer available. Refresh and try again.");
  return mode;
}