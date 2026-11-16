import { round2 } from "@/lib/money";

export type MembershipTier = "bronze" | "silver" | "gold";
export type MembershipMinimums = Partial<Record<MembershipTier, number | null>>;

export function membershipMinimumError(value: string): string | null {
  if (!value.trim()) return null;
  const amount = Number(value);
  return !Number.isFinite(amount) || amount < 0
    ? "Enter a minimum order value of zero or more."
    : null;
}

/** Eligibility uses the item subtotal before discounts, as the POS stamp minimum does. */
export function meetsMembershipMinimum(subtotal: number, minimum: number | null | undefined): boolean {
  if (minimum == null || minimum === 0) return true;
  return Number.isFinite(subtotal) && Number.isFinite(minimum) && round2(subtotal) >= round2(minimum);
}