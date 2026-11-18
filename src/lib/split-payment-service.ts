import { supabase } from "@/lib/supabase";
import { isDemoMode } from "@/lib/demo-supabase";
import { getStorageModeSync } from "@/lib/storage-mode";
import { isOnlineNow } from "@/lib/offline/connectivity";
import { validateSplitPayment, type PaymentAllocation } from "./split-payment";

const setupError = "Split payments need the order payment-breakdown setup on your store database. No payment has been recorded.";
const readyKey = (storeId: string) => `medico:split-payments-ready:${storeId}`;

/** Fails closed until the shared host has the payment_breakdown column. */
export async function requireSplitPaymentSupport(storeId: string) {
  if (isDemoMode() || getStorageModeSync(storeId) === "local") return;
  const key = readyKey(storeId);
  if (!isOnlineNow()) {
    if (localStorage.getItem(key) === "yes") return;
    throw new Error("Connect once to verify split-payment setup before using it offline.");
  }
  const { error } = await (supabase as any).from("medico_orders").select("payment_breakdown").eq("store_id", storeId).limit(0);
  if (error) { localStorage.removeItem(key); throw new Error(setupError); }
  localStorage.setItem(key, "yes");
}

/** Guarded settlement of a pending order: one scoped, original-state conditional update. */
export async function settleSplitPayment(storeId: string, orderId: string, expectedTotal: number, allocation: PaymentAllocation, counterName: string | null) {
  await requireSplitPaymentSupport(storeId);
  if (!isOnlineNow() && !isDemoMode() && getStorageModeSync(storeId) !== "local") throw new Error("Connect to the internet to collect this pending payment.");
  const { data: order, error: readError } = await (supabase as any).from("medico_orders").select("*").eq("store_id", storeId).eq("id", orderId).maybeSingle();
  if (readError) throw readError;
  if (!order || !["pending", "unpaid"].includes(order.payment_status || "pending") || ["deleted", "rejected", "cancelled"].includes(order.status)) throw new Error("This order was changed or already settled. Refresh and try again.");
  if (Number(order.total_amount) !== expectedTotal) throw new Error("The bill total changed. Refresh before collecting payment.");
  const parts = validateSplitPayment(expectedTotal, allocation);
  // Admin-side settlements stay out of counter buckets, like single-method payments.
  const payload = { payment_method: "split", payment_breakdown: parts, payment_status: "paid", amount_paid: expectedTotal, wallet_paid_amount: 0, due_amount: 0, counter_name: counterName || null };
  let q = (supabase as any).from("medico_orders").update(payload).eq("store_id", storeId).eq("id", orderId).eq("total_amount", order.total_amount).eq("status", order.status);
  q = order.payment_status == null ? q.is("payment_status", null) : q.eq("payment_status", order.payment_status);
  const { data, error } = await q.select("*").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Payment was already collected or the order changed. Refresh and try again.");
  return data;
}

/** Partial split + khata in one database transaction. Returns false when the caller should use the routed local/demo path. */
export async function settleSplitDue(storeId: string, orderId: string, total: number, due: number, allocation: PaymentAllocation, name: string, phone: string, counterName: string | null): Promise<boolean> {
  await requireSplitPaymentSupport(storeId);
  if (isDemoMode() || getStorageModeSync(storeId) === "local") return false;
  if (!isOnlineNow()) throw new Error("Connect to record customer dues.");
  const parts = validateSplitPayment(Math.round((total - due) * 100) / 100, allocation);
  const { data, error } = await (supabase as any).rpc("collect_medico_split_due", { _store_id: storeId, _order_id: orderId, _expected_total: total, _due_amount: due, _parts: parts, _customer_name: name, _customer_phone: phone, _counter_name: counterName });
  if (error) throw new Error("Partial split collection could not be saved. Verify the store database setup and refresh before retrying.");
  if (data?.status !== "ok") throw new Error("Partial split payment was not recorded.");
  return true;
}
