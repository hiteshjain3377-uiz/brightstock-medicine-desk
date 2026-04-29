import { supabase } from "@/integrations/supabase/client";

/**
 * Revoke a stamp that was awarded for a specific order when that order is
 * rejected by the cafe admin. Safe to call multiple times — only decrements
 * when there's a stamp to remove.
 *
 * Logic:
 *  - Look up the customer's stamp row for the store.
 *  - If stamps > 0, decrement stamps by 1.
 *  - Decrement total_earned by 1 (floor 0).
 *  - Touch updated_at via supabase default.
 *
 * Note: if the customer had already redeemed (stamps reset to 0), we do not
 * try to "un-redeem" — we just decrement total_earned so lifetime totals stay
 * accurate.
 */
export async function revertStampForRejectedOrder(opts: {
  storeId: string;
  customerPhone: string | null | undefined;
}): Promise<void> {
  const { storeId, customerPhone } = opts;
  if (!storeId || !customerPhone) return;

  try {
    const { data: existing } = await (supabase as any)
      .from("customer_stamps")
      .select("id, stamps, total_earned")
      .eq("store_id", storeId)
      .eq("customer_phone", customerPhone)
      .maybeSingle();

    if (!existing) return;

    const currentStamps = existing.stamps ?? 0;
    const currentEarned = existing.total_earned ?? 0;

    const nextStamps = Math.max(currentStamps - 1, 0);
    const nextEarned = Math.max(currentEarned - 1, 0);

    // No-op if nothing to revert.
    if (nextStamps === currentStamps && nextEarned === currentEarned) return;

    await (supabase as any)
      .from("customer_stamps")
      .update({
        stamps: nextStamps,
        total_earned: nextEarned,
      })
      .eq("id", existing.id);
  } catch (e) {
    console.error("Failed to revert stamp for rejected order:", e);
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
