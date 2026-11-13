import { round2 } from "./money";

// Reserved configuration row in medico_promo_codes, not a customer-entered code.
export const DEFAULT_PROMOTION_CODE = "SALEZYDEFAULT";
export interface DefaultPromotion {
  is_active: boolean | null;
  discount_type: string;
  discount_value: number;
}

export function isValidPromotionValue(type: string, value: number): boolean {
  return Number.isFinite(value) && value > 0 &&
    (type === "flat" || (type === "percentage" && value <= 100));
}

export function promotionDiscount(base: number, type: string, value: number): number {
  const available = Math.max(0, round2(base));
  if (!Number.isFinite(value) || value <= 0) return 0;
  return round2(Math.min(available, type === "percentage" ? available * Math.min(value, 100) / 100 : value));
}

export function defaultPromotionDiscount(base: number, promotion: DefaultPromotion | null): number {
  return promotion?.is_active ? promotionDiscount(base, promotion.discount_type, Number(promotion.discount_value)) : 0;
}

// Store the applied configuration in the existing promo_code snapshot, so edits
// and reprints never depend on today's settings. Labels remain human-readable.
export function defaultPromotionLabel(promotion: DefaultPromotion | null, symbol: string): string | undefined {
  if (!promotion?.is_active || Number(promotion.discount_value) <= 0) return undefined;
  return `Default ${promotion.discount_type === "percentage" ? `${Number(promotion.discount_value)}%` : `${symbol}${round2(Number(promotion.discount_value)).toFixed(2)}`}`;
}

export function readDefaultPromotionSnapshot(label: string | null | undefined): { type: "flat" | "percentage"; value: number } | null {
  const percent = label?.match(/^Default (\d+(?:\.\d+)?)%/);
  if (percent) return { type: "percentage", value: Number(percent[1]) };
  const amount = label?.match(/^Default [^\d]+(\d+(?:\.\d+)?)/);
  return amount ? { type: "flat", value: Number(amount[1]) } : null;
}