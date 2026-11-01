// Order deletion: admin direct deletes, counter requests that need admin
// approval, and a permanent history. A deleted order keeps its row with
// status "deleted" so reports drop it, while the original is snapshotted.
// Stock is never touched here (the stock trigger only runs on new items).
import { supabase } from "@/lib/supabase";
import { supabase as cloud } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/demo-supabase";
import { isOnlineNow } from "@/lib/offline/connectivity";
import { getStorageModeSync } from "@/lib/storage-mode";
import { canPerformDeletionAction, type DeletionMode } from "./order-deletion-access";
import { resolveOrderStaffToken } from "./order-staff-session";

export const DELETED_ORDER_STATUS = "deleted";
const T = "salezy_order_deletions";

export type DeletionStatus = "pending" | "approved" | "rejected";
export interface OrderDeletion {
  id: string;
  store_id: string;
  order_id: string;
  order_number: string | null;
  order_amount: number;
  order_created_at: string | null;
  previous_status: string | null;
  order_snapshot: any;
  source: "admin" | "counter";
  requested_by: string;
  counter_name: string | null;
  reason: string;
  status: DeletionStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  refund_amount: number;
  refund_method: string | null;
  dues_reversed: number;
  counter_seen: boolean;
  created_at: string;
}

type OrderLike = {
  id: string; status?: string | null; total_amount?: number | null; amount_paid?: number | null;
  payment_status?: string | null; payment_method?: string | null; due_amount?: number | null;
};

/** Money already collected for the order → shown as a refund once deleted. */
export function collectedForRefund(o: OrderLike): number {
  const s = (o.payment_status || "").toLowerCase();
  const total = Number(o.total_amount) || 0;
  if (s === "paid" || s === "completed") return Math.max(total, 0);
  if (s === "partial") return Math.min(Math.max(Number(o.amount_paid) || 0, 0), Math.max(total, 0));
  return 0;
}

/** Unpaid part that was put on the customer's dues (khata). */
export function duesToReverse(o: OrderLike): number {
  const s = (o.payment_status || "").toLowerCase();
  if (s !== "due" && s !== "partial") return 0;
  const due = Number(o.due_amount);
  if (due > 0) return due;
  return Math.max((Number(o.total_amount) || 0) - (Number(o.amount_paid) || 0), 0);
}

/** Returns an error message when the order cannot be deleted/requested. */
export function deletionBlockReason(o: OrderLike, existing: Pick<OrderDeletion, "order_id" | "status">[]): string | null {
  if (o.status === DELETED_ORDER_STATUS) return "This order is already deleted.";
  const open = existing.find((d) => d.order_id === o.id && (d.status === "pending" || d.status === "approved"));
  if (open?.status === "approved") return "This order is already deleted.";
  if (open?.status === "pending") return "A deletion request for this order is already waiting for approval.";
  return null;
}


export interface DeletionAccess { storeId: string; mode: DeletionMode; password?: string; counterName?: string }
export async function deletionAction(access: DeletionAccess, action: string, extra: Record<string, unknown> = {}): Promise<any> {
  if (!canPerformDeletionAction(access.mode, action)) throw new Error("Only the store admin can decide deletion requests.");
  if (!isOnlineNow()) throw new Error("Reconnect before deleting or requesting deletion. Offline bills cannot be deleted.");
  if (!isDemoMode() && getStorageModeSync(access.storeId) === "local") throw new Error("Deletion approval is unavailable for on-device Local-plan bills. No Local data has been sent.");
  if (!isDemoMode()) {
    const staffToken = access.password ? undefined : await resolveOrderStaffToken(access.storeId, access.mode, access.counterName);
    const { data, error } = await cloud.functions.invoke("manage-order-deletions", { body: {
      ...extra, action, store_id: access.storeId, mode: access.mode, password: access.password, staff_token: staffToken, counter_name: access.counterName,
    } });
    if (error) {
      let message = error.message;
      try { const body = await (error as any).context?.json(); message = body?.error || message; } catch { /* no response */ }
      throw new Error(message);
    }
    if (data?.error) throw new Error(data.error);
    return data?.data;
  }
  // Isolated demo-only simulation. Never used for real store writes or authorization.
  const db = supabase as any;
  const { data: rows } = await db.from(T).select("*").eq("store_id", access.storeId);
  if (action === "list") return (rows || []).filter((d: OrderDeletion) => access.mode === "admin" || d.counter_name === access.counterName);
  const req = (rows || []).find((d: OrderDeletion) => d.id === extra.request_id);
  if (action === "seen") { await db.from(T).update({ counter_seen: true }).eq("id", extra.request_id); return; }
  if (["approve", "reject"].includes(action) && req?.status !== "pending") throw new Error("This request was already decided.");
  if (action === "reject") { await db.from(T).update({ status: "rejected", reviewed_by: "Store Admin", reviewed_at: new Date().toISOString(), counter_seen: false }).eq("id", req.id); return; }
  const { data: order } = await db.from("salezy_orders").select("*").eq("id", extra.order_id || req?.order_id).maybeSingle();
  if (!order || order.store_id !== access.storeId) throw new Error("Order not found.");
  const block = deletionBlockReason(order, rows || []);
  if (block && !(action !== "request" && block.includes("waiting"))) throw new Error(block);
  if (["delete", "request"].includes(action) && !String(extra.reason || "").trim()) throw new Error("Please enter a reason.");
  const { data: items } = await db.from("salezy_order_items").select("*").eq("order_id", order.id);
  const pending = req || (rows || []).find((d: OrderDeletion) => d.order_id === order.id && d.status === "pending");
  const payload = { store_id: access.storeId, order_id: order.id, order_number: order.order_number,
    order_amount: order.total_amount, order_created_at: order.created_at, previous_status: order.status,
    order_snapshot: { ...order, items: items || [] }, reason: String(extra.reason || pending?.reason || ""),
    source: pending?.source || (action === "request" ? "counter" : "admin"), requested_by: pending?.requested_by || access.counterName || "Store Admin",
    counter_name: pending?.counter_name || access.counterName || null,
    status: action === "request" ? "pending" : "approved", created_at: pending?.created_at || new Date().toISOString(),
    reviewed_by: action === "request" ? null : "Store Admin", reviewed_at: action === "request" ? null : new Date().toISOString(),
    refund_amount: action === "request" ? 0 : collectedForRefund(order), refund_method: order.payment_method, counter_seen: false, dues_reversed: 0,
  };
  if (pending) await db.from(T).update(payload).eq("id", pending.id); else await db.from(T).insert(payload);
  if (action !== "request") await db.from("salezy_orders").update({ status: "deleted" }).eq("id", order.id);
}
