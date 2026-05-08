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
