import { supabase } from "@/lib/supabase";
import { applySALEzyWalletTransaction } from "@/lib/salezy-wallet";

export const RETURN_REASONS = [
  "Wrong size / colour",
  "Defective",
  "Damaged in transit",
  "Not as described",
  "Changed mind",
  "Expired",
  "Other",
] as const;

export const REFUND_MODES = [
  "Cash",
  "UPI",
  "Card",
  "Wallet",
  "Adjust against dues",
  "No refund (exchange)",
] as const;

export interface ReturnLine {
  catalog_item_id: string | null;
  item_name: string;
  quantity: number;
  unit_price: number;
  tax_amount: number;
  restocked: boolean;
  reason: string;
  refund_amount: number;
}

export interface ReturnInput {
  storeId: string;
  orderId?: string | null;
  orderNumber?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  refundMode: string;
  note?: string | null;
  performedBy?: string | null;
  lines: ReturnLine[];
}

export async function saveCustomerReturn(input: ReturnInput) {
  const groupId = crypto.randomUUID();
  const cn = `CN-${Date.now().toString().slice(-8)}`;
  const totalRefund = input.lines.reduce((s, l) => s + (Number(l.refund_amount) || 0), 0);
  const phone = (input.customerPhone || "").replace(/[^0-9]/g, "");

  // Refund side-effects first so a failed wallet/dues call stops the save.
  if (totalRefund > 0 && input.refundMode === "Wallet") {
    if (!phone) throw new Error("Customer phone is needed to refund to wallet.");
    await applySALEzyWalletTransaction({
      storeId: input.storeId, customerPhone: phone, customerName: input.customerName || undefined,
      type: "refund", amount: totalRefund, paymentMethod: "return",
      note: `Customer return ${cn}${input.orderNumber ? ` (order ${input.orderNumber})` : ""}`,
      orderId: input.orderId || undefined, orderNumber: input.orderNumber || undefined,
    } as any);
  }
  if (totalRefund > 0 && input.refundMode === "Adjust against dues") {
    if (!phone) throw new Error("Customer phone is needed to adjust dues.");
    const { error } = await (supabase as any).rpc("salezy_apply_customer_due", {
      _store_id: input.storeId, _customer_phone: phone, _customer_name: input.customerName || null,
      _order_id: input.orderId || null, _order_number: `RETURN-${cn}`, _add: 0, _clear: totalRefund,
    });
    if (error) throw error;
  }

  const rows: any[] = [];
  for (const l of input.lines) {
    let before: number | null = null;
    let after: number | null = null;
    if (l.restocked && l.catalog_item_id) {
      const { data: item } = await (supabase as any).from("salezy_catalog_items").select("stock").eq("id", l.catalog_item_id).maybeSingle();
      if (item && item.stock !== null && item.stock !== undefined) {
        before = Number(item.stock) || 0;
        after = before + Number(l.quantity);
        await (supabase as any).from("salezy_catalog_items").update({ stock: after, is_available: true }).eq("id", l.catalog_item_id);
      }
    }
    rows.push({
      store_id: input.storeId, return_group_id: groupId, credit_note_number: cn,
      order_id: input.orderId || null, order_number: input.orderNumber || null,
      catalog_item_id: l.catalog_item_id, item_name: l.item_name, quantity: l.quantity,
      unit_price: l.unit_price, tax_amount: l.tax_amount, restocked: l.restocked,
      stock_before: before, stock_after: after, reason: l.reason,
      refund_amount: l.refund_amount, refund_mode: input.refundMode,
      customer_name: input.customerName || null, customer_phone: phone || null,
      note: input.note || null, performed_by: input.performedBy || null,
    });
  }
  const { error } = await (supabase as any).from("salezy_customer_returns").insert(rows);
  if (error) throw error;
  return { creditNote: cn, totalRefund };
}
