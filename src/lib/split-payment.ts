export const SPLIT_METHODS = ["cash", "upi", "card"] as const;
export type SplitMethod = typeof SPLIT_METHODS[number];
export type PaymentAllocation = Record<SplitMethod, number>;
export type SplitDraft = Record<SplitMethod, string>;
export const emptySplitDraft = (): SplitDraft => ({ cash: "", upi: "", card: "" });
export function paymentPaise(value: unknown): number {
  if (typeof value !== "number" && typeof value !== "string") throw new Error("Enter a valid payment amount.");
  const text = String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error("Use non-negative amounts with at most two decimal places.");
  const n = Number(text);
  const paise = Math.round(n * 100);
  if (!Number.isFinite(n) || !Number.isSafeInteger(paise)) throw new Error("Invalid payment amount.");
  return paise;
}
export function validateSplitPayment(total: number, draft: SplitDraft | PaymentAllocation): PaymentAllocation {
  const allocation = validatePaymentAllocation(total, draft);
  if (SPLIT_METHODS.filter(m => allocation[m] > 0).length < 2) throw new Error("Enter amounts for at least two payment methods.");
  return allocation;
}
export function validatePaymentAllocation(total: number, draft: SplitDraft | PaymentAllocation): PaymentAllocation {
  const target = paymentPaise(Math.round(total * 100) / 100);
  const paise = SPLIT_METHODS.map(m => paymentPaise(draft[m] === "" ? 0 : draft[m]));
  const sum = paise.reduce((a, b) => a + b, 0);
  if (sum !== target) throw new Error(sum > target ? "Payment amounts exceed the payable balance." : "Allocate the full payable balance before confirming.");
  return { cash: paise[0] / 100, upi: paise[1] / 100, card: paise[2] / 100 };
}
export function splitMethodLabel(method: SplitMethod): string {
  return method === "upi" ? "UPI" : method === "cash" ? "Cash" : "Card";
}
export function formatPaymentAllocation(allocation: PaymentAllocation, symbol = "₹"): string {
  return SPLIT_METHODS.filter(m => Number(allocation[m]) > 0).map(m => `${splitMethodLabel(m)} ${symbol}${Number(allocation[m]).toFixed(2)}`).join(" + ");
}
export interface PaymentOrder {
  total_amount?: number | string | null;
  amount_paid?: number | string | null;
  wallet_paid_amount?: number | string | null;
  previous_dues_cleared?: number | string | null;
  payment_status?: string | null;
  payment_method?: string | null;
  payment_breakdown?: PaymentAllocation | null;
}
/** Saved allocation is bill-only; prior dues are attributed in the dues ledger. */
export function orderPaymentAllocation(order: PaymentOrder): PaymentAllocation & { wallet: number; other: number } {
  const zero = { cash: 0, upi: 0, card: 0, wallet: 0, other: 0 };
  if (["pending", "unpaid", "due"].includes((order.payment_status || "pending").toLowerCase())) return zero;
  const total = Math.max(0, Number(order.total_amount) || 0);
  const paid = ["paid", "completed"].includes((order.payment_status || "").toLowerCase()) ? total : Math.max(0, (Number(order.amount_paid) || 0) - (order.payment_breakdown ? (Number(order.previous_dues_cleared) || 0) : 0));
  const wallet = Math.min(paid, order.payment_breakdown ? total : paid, Math.max(0, Number(order.wallet_paid_amount) || 0));
  const remaining = Math.max(0, Math.round((paid - wallet) * 100) / 100);
  if (order.payment_breakdown) {
    try {
      const parts = validatePaymentAllocation(remaining, order.payment_breakdown);
      return { ...parts, wallet, other: 0 };
    } catch { return { ...zero, wallet, other: remaining }; }
  }
  const method = (order.payment_method || "").toLowerCase();
  if (method === "wallet") return { ...zero, wallet: paid };
  return (SPLIT_METHODS as readonly string[]).includes(method) ? { ...zero, wallet, [method]: remaining } : { ...zero, wallet, other: remaining };
}
/** Only new split audit rows carry tender attribution; never invent methods for legacy repayments. */
export function duesPaymentAllocation(row: { previous_dues_cleared?: unknown; payment_breakdown?: PaymentAllocation | null }): PaymentAllocation {
  try { return row.payment_breakdown ? validatePaymentAllocation(Number(row.previous_dues_cleared), row.payment_breakdown) : { cash: 0, upi: 0, card: 0 }; }
  catch { return { cash: 0, upi: 0, card: 0 }; }
}
/** Split this checkout's non-wallet collection proportionally between new bill and old dues. */
export function separatePriorDues(allocation: PaymentAllocation, billCashLike: number): { bill: PaymentAllocation; previousDues: PaymentAllocation } {
  const source = SPLIT_METHODS.map(m => paymentPaise(allocation[m]));
  const sum = source.reduce((a, b) => a + b, 0);
  const target = paymentPaise(Math.round(billCashLike * 100) / 100);
  if (target > sum) throw new Error("Bill allocation exceeds collected payments.");
  const result = source.map(n => sum ? Math.floor(n * target / sum) : 0);
  let rest = target - result.reduce((a, b) => a + b, 0);
  for (let i = 0; rest > 0; i = (i + 1) % 3) if (result[i] < source[i]) { result[i]++; rest--; }
  return { bill: { cash: result[0] / 100, upi: result[1] / 100, card: result[2] / 100 }, previousDues: { cash: (source[0] - result[0]) / 100, upi: (source[1] - result[1]) / 100, card: (source[2] - result[2]) / 100 } };
}
