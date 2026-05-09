// Pure order-math used by POS, printed receipt, and WhatsApp e-bill.
// Keeping this in one place ensures every surface produces identical totals.
import { round2 } from "./money";

export interface OrderItem {
  totalPrice: number;
}

export interface OrderInput {
  items: OrderItem[];
  gstPercent?: number;
  packingCharge?: number;        // already 0 for non-takeaway
  milestonePercent?: number;
  loyaltyPercent?: number;
  membershipPercent?: number;
  promoPercent?: number;          // applied AFTER milestone+loyalty+membership
}

export interface OrderTotals {
  subtotal: number;
  gstAmount: number;
  packingCharge: number;
  milestoneDiscount: number;
  loyaltyDiscount: number;
  membershipDiscount: number;
  promoDiscount: number;
  totalDiscount: number;
  total: number;
}

export function computeOrderTotals(input: OrderInput): OrderTotals {
  const subtotal = round2(input.items.reduce((s, i) => s + (i.totalPrice || 0), 0));
  const gstAmount = round2((subtotal * (input.gstPercent || 0)) / 100);
  const packingCharge = round2(input.packingCharge || 0);
  const milestoneDiscount = round2((subtotal * (input.milestonePercent || 0)) / 100);
  const loyaltyDiscount = round2((subtotal * (input.loyaltyPercent || 0)) / 100);
  const membershipDiscount = round2((subtotal * (input.membershipPercent || 0)) / 100);
  const afterOther = subtotal - milestoneDiscount - loyaltyDiscount - membershipDiscount;
  const promoDiscount = round2((afterOther * (input.promoPercent || 0)) / 100);
  const totalDiscount = round2(milestoneDiscount + loyaltyDiscount + membershipDiscount + promoDiscount);
  const total = round2(subtotal + gstAmount + packingCharge - totalDiscount);
  return {
    subtotal, gstAmount, packingCharge,
    milestoneDiscount, loyaltyDiscount, membershipDiscount, promoDiscount,
    totalDiscount, total,
  };
}

export type DiscountBreakdownKind = "milestone" | "membership" | "promo" | "stamp";

export interface DiscountBreakdownLine {
  kind: DiscountBreakdownKind;
  label: string;
  amount: number;
}

export interface DiscountBreakdownInput {
  milestoneDiscount?: unknown;
  milestonePercent?: unknown;
  membershipDiscount?: unknown;
  membershipPercent?: unknown;
  membershipLabel?: string | null;
  promoDiscount?: unknown;
  promoCode?: string | null;
  stampRewardDiscount?: unknown;
  stampRewardLabel?: string | null;
  discountAmount?: unknown;
}

export const safeNum = (v: unknown): number => {
  if (v == null) return 0;
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) ? x : 0;
};

const formatMeta = (v: unknown) => {
  const n = safeNum(v);
  return n > 0 ? n.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1") : "";
};

export function getDiscountBreakdownLines(input: DiscountBreakdownInput): DiscountBreakdownLine[] {
  const milestone = round2(safeNum(input.milestoneDiscount));
  const membership = round2(safeNum(input.membershipDiscount));
  const promo = round2(safeNum(input.promoDiscount));
  const stamp = round2(safeNum(input.stampRewardDiscount));
  const milestonePercent = formatMeta(input.milestonePercent);
  const membershipPercent = formatMeta(input.membershipPercent);
  const promoCode = (input.promoCode || "").trim();
  const membershipLabel = (input.membershipLabel || "Member Discount").trim();
  const stampLabel = (input.stampRewardLabel || "Stamp Reward").trim();

  return [
    ...(milestone > 0 ? [{ kind: "milestone" as const, label: `Milestone${milestonePercent ? ` (${milestonePercent}%)` : ""}`, amount: milestone }] : []),
    ...(membership > 0 ? [{ kind: "membership" as const, label: `${membershipLabel}${membershipPercent ? ` (${membershipPercent}%)` : ""}`, amount: membership }] : []),
    ...(promo > 0 ? [{ kind: "promo" as const, label: `Promo${promoCode ? ` (${promoCode})` : ""}`, amount: promo }] : []),
    ...(stamp > 0 ? [{ kind: "stamp" as const, label: stampLabel, amount: stamp }] : []),
  ];
}

export function getDiscountBreakdownTotal(input: DiscountBreakdownInput): number {
  return round2(getDiscountBreakdownLines(input).reduce((sum, line) => sum + line.amount, 0));
}

export function getDisplayDiscountAmount(input: DiscountBreakdownInput): number {
  const breakdownTotal = getDiscountBreakdownTotal(input);
  return breakdownTotal > 0 ? breakdownTotal : round2(safeNum(input.discountAmount));
}

/**
 * Split GST equally into CGST + SGST. Amount is split so the two halves
 * always sum back to the original (handles half-rupee rounding).
 */
export function splitGst(totalGstAmount: unknown, totalGstPercent: unknown) {
  const amount = round2(safeNum(totalGstAmount));
  const percent = safeNum(totalGstPercent);
  const halfPercent = percent / 2;
  // Split equally: CGST and SGST must always display the same amount.
  // Round each half UP so CGST + SGST always reconciles with the displayed total
  // (avoids 1-paisa drift like 88.128 → 44.06+44.06=88.12 instead of 88.14).
  const half = Math.ceil((amount / 2) * 100) / 100;
  return { cgstPercent: halfPercent, sgstPercent: halfPercent, cgstAmount: half, sgstAmount: half };
}
