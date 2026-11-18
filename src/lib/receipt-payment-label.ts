import { formatPaymentAllocation, type PaymentOrder } from "./split-payment";

/** Receipt "Paid by" label: the saved split breakdown, the recorded mode, or PENDING until settled. */
export function receiptPaymentLabel(order: PaymentOrder, symbol = "₹"): string {
  const method = (order.payment_method || "").trim();
  if (!method || (order.payment_status || "").toLowerCase() === "pending") return "PENDING";
  if (order.payment_breakdown) {
    const wallet = Number(order.wallet_paid_amount) || 0;
    return formatPaymentAllocation(order.payment_breakdown, symbol) + (wallet > 0 ? ` + Wallet ${symbol}${wallet.toFixed(2)}` : "");
  }
  return method;
}
