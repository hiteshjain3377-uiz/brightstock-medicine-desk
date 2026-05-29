import { round2 } from "@/lib/money";

export function getStampRewardMinimumBase(opts: {
  preDiscountTaxableBase: number;
  milestoneDiscount?: number;
  membershipDiscount?: number;
  loyaltyDiscount?: number;
}) {
  return Math.max(0, round2(
    (Number(opts.preDiscountTaxableBase) || 0)
      - (Number(opts.milestoneDiscount) || 0)
      - (Number(opts.membershipDiscount) || 0)
      - (Number(opts.loyaltyDiscount) || 0)
  ));
}

export function canApplyStampReward(opts: {
  earnsRewardThisOrder: boolean;
  minOrderValue?: number | null;
  minimumBase: number;
}) {
  if (!opts.earnsRewardThisOrder) return false;
  const minOrderValue = Number(opts.minOrderValue) || 0;
  if (minOrderValue <= 0) return true;
  return round2(Number(opts.minimumBase) || 0) >= round2(minOrderValue);
}