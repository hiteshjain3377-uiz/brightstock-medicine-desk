import { supabase } from "@/integrations/supabase/client";

export type RevertStampStatus =
  | "reverted"
  | "no_row"
  | "already_zero"
  | "already_reverted_for_order"
  | "invalid_input"
  | "error";

export interface RevertStampResult {
  status: RevertStampStatus;
  stamps?: number;
  total_earned?: number;
  previous_stamps?: number;
  previous_total_earned?: number;
  error?: string;
}

/**
 * Revoke a stamp that was awarded for a specific order when that order is
 * rejected by the cafe admin. Delegates to the `revert_customer_stamp`
 * Postgres function which:
 *  - locks the row (race-safe against concurrent rejects)
 *  - returns "no_row" if the customer has no stamp record
 *  - returns "already_zero" if both counters are already 0
 *  - otherwise decrements stamps + total_earned by 1 (floored at 0)
 */
export async function revertStampForRejectedOrder(opts: {
  storeId: string;
  customerPhone: string | null | undefined;
  orderId?: string | null;
}): Promise<RevertStampResult> {
  const { storeId, customerPhone, orderId } = opts;
  if (!storeId || !customerPhone) {
    return { status: "invalid_input" };
  }

  try {
    const { data, error } = await (supabase as any).rpc(
      "revert_customer_stamp",
      {
        _store_id: storeId,
        _customer_phone: customerPhone,
        _order_id: orderId ?? null,
      }
    );

    if (error) {
      console.error("revert_customer_stamp RPC error:", error);
      return { status: "error", error: error.message };
    }

    return (data ?? { status: "error" }) as RevertStampResult;
  } catch (e: any) {
    console.error("Failed to revert stamp for rejected order:", e);
    return { status: "error", error: e?.message ?? String(e) };
  }
}

/**
 * Pure predicate: should we revoke a stamp for this order status transition?
 * Used by both OrderManagement and CounterOrdersTab to ensure stamps are only
 * pulled back when an order moves from a non-rejected state INTO rejected.
 */
export function shouldRevertStampOnTransition(opts: {
  prevStatus: string | null | undefined;
  nextStatus: string;
  customerPhone: string | null | undefined;
  storeId: string | null | undefined;
}): boolean {
  return (
    opts.nextStatus === "rejected" &&
    opts.prevStatus !== "rejected" &&
    !!opts.customerPhone &&
    !!opts.storeId
  );
}
