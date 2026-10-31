import { daysUntilExpiry, expiryState } from "./inventory-expiry";
import { effectiveVariantDates, type VariantDates } from "./variant-entry";

export function getVariantExpiryEntries(
  items: (VariantDates & { id: string; name: string; stock: number | null; category_name?: string })[],
  variantsByItem: Record<string, (VariantDates & { id: string; name: string; stock?: number | null })[]>,
  nearDays: number,
) {
  return items.flatMap(item => {
    const variants = variantsByItem[item.id] || [];
    return variants.length ? variants.map(v => ({ ...effectiveVariantDates(v, item),
      id: v.id, itemId: item.id, name: item.name, variantName: v.name,
      stock: v.stock ?? null, category_name: item.category_name }))
      : [{ ...item, itemId: item.id, variantName: "" }];
  }).filter(entry => ["near", "expired"].includes(expiryState(entry.expiry_date, nearDays) || ""))
    .sort((a, b) => (daysUntilExpiry(a.expiry_date) ?? 0) - (daysUntilExpiry(b.expiry_date) ?? 0));
}