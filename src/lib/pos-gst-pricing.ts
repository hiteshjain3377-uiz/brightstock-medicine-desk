import { round2 } from "./money";

/** The saved GST Pricing switch gates tax on new POS bills only. */
export function posGstPricing(enabled: boolean, afterDiscount: number, effectivePercent: number, pricesIncludeGst = true) {
  const base = Math.max(0, round2(afterDiscount));
  const gstPercent = enabled ? Math.max(0, effectivePercent) : 0;
  const gstAmount = gstPercent > 0 ? round2(base * gstPercent / (pricesIncludeGst ? 100 + gstPercent : 100)) : 0;
  const total = pricesIncludeGst ? base : round2(base + gstAmount);
  return { gstPercent, gstAmount, netTaxable: pricesIncludeGst ? round2(base - gstAmount) : base, total };
}