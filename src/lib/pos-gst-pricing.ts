import { round2 } from "./money";

/** The saved GST Pricing switch gates tax on new POS bills only. */
export function posGstPricing(enabled: boolean, afterDiscount: number, effectivePercent: number) {
  const total = Math.max(0, round2(afterDiscount));
  const gstPercent = enabled ? Math.max(0, effectivePercent) : 0;
  const gstAmount = gstPercent > 0 ? round2(total * gstPercent / (100 + gstPercent)) : 0;
  return { gstPercent, gstAmount, netTaxable: round2(total - gstAmount), total };
}