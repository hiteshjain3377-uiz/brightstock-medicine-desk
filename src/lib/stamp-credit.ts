import { supabase } from "@/lib/supabase";

export type CreditStampStatus =
  | "credited"
  | "already_credited_for_order"
  | "below_min_order_value"
  | "stamp_program_disabled"
  | "invalid_input"
  | "error";

export interface CreditStampResult {
  status: CreditStampStatus;
  stamps?: number;
  total_earned?: number;
  previous_stamps?: number;
  reward_earned?: boolean;
  error?: string;
}

/**
 * Award a single loyalty stamp to a customer for a given order.
 * Idempotent per order: calling twice for the same order_id is a no-op.
 * Used when the store admin/counter ACCEPTS a QR-catalog order.
 */
export async function creditStampForAcceptedOrder(opts: {
  storeId: string;
  customerPhone: string | null | undefined;
  orderId: string;
  customerName?: string | null;
  stampsRequired?: number;
}): Promise<CreditStampResult> {
  const { storeId, customerPhone, orderId, customerName, stampsRequired } = opts;
  if (!storeId || !customerPhone || !orderId) {
    return { status: "invalid_input" };
  }
  try {
    const [{ data: settings, error: settingsError }, { data: order, error: orderError }] = await Promise.all([
      supabase
        .from("salezy_stamp_settings")
        .select("is_enabled, stamps_required, min_order_value")
        .eq("store_id", storeId)
        .maybeSingle(),
      supabase
        .from("salezy_orders")
        .select("total_amount")
        .eq("id", orderId)
        .eq("store_id", storeId)
        .maybeSingle(),
    ]);

    if (settingsError || orderError || !order) {
      console.error("Unable to verify stamp eligibility:", settingsError || orderError || "order not found");
      return { status: "error", error: "Unable to verify stamp eligibility" };
    }

    if (!settings?.is_enabled) {
      return { status: "stamp_program_disabled" };
    }

    const minOrderValue = Number((settings as any).min_order_value) || 0;
    const orderTotal = Number((order as any).total_amount) || 0;
    if (orderTotal < minOrderValue) {
      return { status: "below_min_order_value" };
    }

    const effectiveStampsRequired = Number((settings as any).stamps_required) || stampsRequired || 10;

    const { data, error } = await (supabase as any).rpc("salezy_credit_customer_stamp", {
      _store_id: storeId,
      _customer_phone: customerPhone,
      _order_id: orderId,
      _customer_name: customerName ?? null,
      _stamps_required: effectiveStampsRequired,
    });
    if (error) {
      console.error("credit_customer_stamp RPC error:", error);
      return { status: "error", error: error.message };
    }
    return (data ?? { status: "error" }) as CreditStampResult;
  } catch (e: any) {
    console.error("Failed to credit stamp:", e);
    return { status: "error", error: e?.message ?? String(e) };
  }
}

/**
 * Should we award a stamp on this order-status transition?
 * Only when an order moves from a non-accepted state INTO accepted,
 * and the customer is identifiable (has a phone).
 */
export function shouldCreditStampOnTransition(opts: {
  prevStatus: string | null | undefined;
  nextStatus: string;
  customerPhone: string | null | undefined;
  storeId: string | null | undefined;
}): boolean {
  return (
    opts.nextStatus === "accepted" &&
    opts.prevStatus !== "accepted" &&
    opts.prevStatus !== "completed" &&
    !!opts.customerPhone &&
    !!opts.storeId
  );
}

/**
 * Fetch the configured stamps_required for a store (defaults to 10).
 */
export async function getStoreStampsRequired(storeId: string): Promise<number> {
  const cfg = await getStoreStampConfig(storeId);
  return cfg.stampsRequired;
}

/**
 * Fetch the full stamp config (enabled flag, stamps required, min order value).
 * stampsRequired = 0 means the program is disabled (do not credit).
 */
export async function getStoreStampConfig(storeId: string): Promise<{
  stampsRequired: number;
  minOrderValue: number;
  isEnabled: boolean;
}> {
  try {
    const { data } = await supabase
      .from("salezy_stamp_settings")
      .select("is_enabled, stamps_required, min_order_value")
      .eq("store_id", storeId)
      .maybeSingle();
    const enabled = !!(data as any)?.is_enabled;
    return {
      isEnabled: enabled,
      stampsRequired: enabled ? ((data as any)?.stamps_required ?? 10) : 0,
      minOrderValue: Number((data as any)?.min_order_value) || 0,
    };
  } catch (e) {
    console.error("Failed to fetch stamp settings:", e);
    return { isEnabled: false, stampsRequired: 0, minOrderValue: 0 };
  }
}
