import { DEFAULT_PROMOTION_CODE } from "./default-promotion";

/** All active, customer-entered codes matching the typed prefix. */
export function activePromoCodes<T extends { code: string; is_active: boolean | null }>(codes: T[]): T[] {
  return codes.filter(code => code.is_active === true && code.code.toUpperCase() !== DEFAULT_PROMOTION_CODE)
    .sort((a, b) => a.code.localeCompare(b.code));
}

export function meetsPromoMinimum(promo: { min_order_value: number | null }, subtotal: number): boolean {
  return subtotal >= (Number(promo.min_order_value) || 0);
}

export function matchingPromoCodes<T extends { code: string; is_active: boolean | null }>(codes: T[], input: string): T[] {
  const prefix = input.trim().toUpperCase();
  if (prefix.length < 2) return [];
  return activePromoCodes(codes).filter(code => code.code.toUpperCase().startsWith(prefix));
}