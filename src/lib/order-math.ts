// Pure order-math used by POS, printed receipt, and WhatsApp e-bill.
// Keeping this in one place ensures every surface produces identical totals.
import { ceil2, round2 } from "./money";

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
  taxableBase: number;
  netTaxable: number;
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
  const packingCharge = round2(input.packingCharge || 0);
  const taxableBase = round2(subtotal + packingCharge);
  const milestoneDiscount = round2((taxableBase * (input.milestonePercent || 0)) / 100);
  const afterMilestone = Math.max(0, taxableBase - milestoneDiscount);
  const membershipDiscount = round2((afterMilestone * (input.membershipPercent || 0)) / 100);
  const afterMembership = Math.max(0, afterMilestone - membershipDiscount);
  const loyaltyDiscount = round2((afterMembership * (input.loyaltyPercent || 0)) / 100);
  const afterLoyalty = Math.max(0, afterMembership - loyaltyDiscount);
  const promoDiscount = round2((afterLoyalty * (input.promoPercent || 0)) / 100);
  const totalDiscount = round2(milestoneDiscount + loyaltyDiscount + membershipDiscount + promoDiscount);
  const netTaxable = Math.max(0, round2(taxableBase - totalDiscount));
  const { totalGstAmount: gstAmount } = splitGstFromTaxable(netTaxable, input.gstPercent || 0);
  const total = round2(netTaxable + gstAmount);
  return {
    subtotal, taxableBase, netTaxable, gstAmount, packingCharge,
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

// ── Customer dues (khata) helpers ───────────────────────────────────────────
// Used by every bill renderer (POS dialog, printed receipt, BillView, WhatsApp
// bill) so the "Previous Dues / New Dues / Paid / Outstanding" block stays
// identical everywhere.
export interface DuesBlockInput {
  billTotal: unknown;            // this order's grand total (after discounts + GST)
  previousDuesCleared?: unknown; // old khata amount settled with this bill
  newDueAmount?: unknown;        // amount of THIS bill put on khata
  remainingDuesAfter?: unknown;  // outstanding khata balance AFTER this bill
}

export interface DuesBlockLines {
  billTotal: number;
  previousDuesCleared: number;
  newDueAmount: number;
  amountPaid: number;            // collected today in cash/upi/card
  remainingDuesAfter: number;    // outstanding after this bill
  hasAnyDuesActivity: boolean;
}

export function getDuesBlock(input: DuesBlockInput): DuesBlockLines {
  const billTotal = round2(safeNum(input.billTotal));
  const previousDuesCleared = round2(safeNum(input.previousDuesCleared));
  const newDueAmount = round2(safeNum(input.newDueAmount));
  const amountPaid = round2(Math.max(0, billTotal + previousDuesCleared - newDueAmount));
  const remainingDuesAfter = round2(safeNum(input.remainingDuesAfter));
  return {
    billTotal,
    previousDuesCleared,
    newDueAmount,
    amountPaid,
    remainingDuesAfter,
    hasAnyDuesActivity: previousDuesCleared > 0 || newDueAmount > 0 || remainingDuesAfter > 0,
  };
}

// ── Dues validator ──────────────────────────────────────────────────────────
// Cross-checks billTotal / previousDuesCleared / newDueAmount / outstanding
// so a malformed bill (negative values, paid mismatch, cleared > balance)
// is caught BEFORE we hit the DB. Used by POS handleCheckout.
export interface DuesValidatorInput {
  billTotal: unknown;
  previousDueBalance?: unknown;   // balance BEFORE this bill (server snapshot)
  previousDuesCleared?: unknown;
  newDueAmount?: unknown;
  amountPaid?: unknown;            // optional: if omitted we recompute
  remainingDuesAfter?: unknown;    // optional: if omitted we recompute
}
export interface DuesValidatorResult {
  ok: boolean;
  errors: string[];
  normalized: {
    billTotal: number;
    previousDueBalance: number;
    previousDuesCleared: number;
    newDueAmount: number;
    amountPaid: number;
    remainingDuesAfter: number;
  };
}
export function validateDuesBlock(input: DuesValidatorInput): DuesValidatorResult {
  const billTotal = round2(safeNum(input.billTotal));
  const previousDueBalance = round2(safeNum(input.previousDueBalance));
  const previousDuesCleared = round2(safeNum(input.previousDuesCleared));
  const newDueAmount = round2(safeNum(input.newDueAmount));
  const expectedPaid = round2(Math.max(0, billTotal + previousDuesCleared - newDueAmount));
  const expectedOutstanding = round2(Math.max(0, previousDueBalance - previousDuesCleared + newDueAmount));
  const amountPaid = input.amountPaid == null ? expectedPaid : round2(safeNum(input.amountPaid));
  const remainingDuesAfter = input.remainingDuesAfter == null ? expectedOutstanding : round2(safeNum(input.remainingDuesAfter));
  const errors: string[] = [];
  const EPS = 0.01;
  const eq = (a: number, b: number) => Math.abs(a - b) <= EPS;
  if (billTotal < 0) errors.push("Bill total cannot be negative");
  if (previousDuesCleared < 0) errors.push("Cleared amount cannot be negative");
  if (newDueAmount < 0) errors.push("New due cannot be negative");
  if (amountPaid < 0) errors.push("Amount paid cannot be negative");
  if (remainingDuesAfter < 0) errors.push("Outstanding cannot be negative");
  if (newDueAmount > billTotal + EPS) errors.push(`New due (${newDueAmount}) exceeds bill total (${billTotal})`);
  if (input.previousDueBalance != null && previousDuesCleared > previousDueBalance + EPS) {
    errors.push(`Cleared (${previousDuesCleared}) exceeds previous balance (${previousDueBalance})`);
  }
  if (!eq(amountPaid, expectedPaid)) {
    errors.push(`Amount paid mismatch: got ${amountPaid}, expected ${expectedPaid}`);
  }
  if (input.remainingDuesAfter != null && !eq(remainingDuesAfter, expectedOutstanding)) {
    errors.push(`Outstanding mismatch: got ${remainingDuesAfter}, expected ${expectedOutstanding}`);
  }
  return {
    ok: errors.length === 0,
    errors,
    normalized: { billTotal, previousDueBalance, previousDuesCleared, newDueAmount, amountPaid, remainingDuesAfter },
  };
}

export function splitGstFromTaxable(netTaxableValue: unknown, totalGstPercent: unknown) {
  const taxable = round2(safeNum(netTaxableValue));
  const percent = safeNum(totalGstPercent);
  const halfPercent = percent / 2;
  const half = ceil2((taxable * halfPercent) / 100);
  return { cgstPercent: halfPercent, sgstPercent: halfPercent, cgstAmount: half, sgstAmount: half, totalGstAmount: round2(half + half) };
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
  const half = ceil2(amount / 2);
  return { cgstPercent: halfPercent, sgstPercent: halfPercent, cgstAmount: half, sgstAmount: half };
}

/** Resolve displayed taxable value from the saved bill, never today's GST settings. */
export function displayTaxableValue(afterDiscount: unknown, gstAmount: unknown, total: unknown, itemTax: unknown = 0): number {
  const base = Math.max(0, round2(safeNum(afterDiscount)));
  const gst = round2(safeNum(gstAmount));
  const t = round2(safeNum(total));
  const extra = round2(safeNum(itemTax));
  if (gst <= 0 || t <= 0) return base;
  const inclusive = Math.abs(t - (base + extra)) <= 0.02 && Math.abs(t - (base + gst + extra)) > 0.02;
  // Rounded totals still contain the original GST; never carve rounding out of tax.
  const roundedInclusive = Number.isInteger(t) && roundsToWhole(base + extra, t) && !roundsToWhole(base + gst + extra, t);
  return inclusive || roundedInclusive ? Math.max(0, round2(base - gst)) : base;
}

/** Saved totals are authoritative; do not consult the current store switch. */
export function displayRoundOff(afterDiscount: unknown, gst: unknown, total: unknown, itemTax: unknown = 0): number {
  const t = round2(safeNum(total));
  const taxable = displayTaxableValue(afterDiscount, gst, t, itemTax);
  const actual = round2(taxable + safeNum(gst) + safeNum(itemTax));
  const adjustment = round2(t - actual);
  return Number.isInteger(t) && roundsToWhole(actual, t) && Math.abs(adjustment) < 1 ? adjustment : 0;
}

/** Bills rounded up (current rule) or to the nearest rupee (older saved bills). */
function roundsToWhole(amount: number, total: number): boolean {
  const a = round2(amount);
  return Math.ceil(a) === total || Math.round(a) === total;
}
