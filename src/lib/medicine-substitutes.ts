import { medicineReferenceKey, type MedicineReference } from "./medicine-reference";
import { effectiveVariantDates } from "./variant-entry";
import { batchesFromRow, sellableBatchUnits } from "./medicine-batches";

export interface MedicineStockItem {
  id: string;
  store_id?: string;
  name: string;
  price: number;
  stock?: number | null;
  is_available?: boolean | null;
  manufacturer?: string | null;
  rack_location?: string | null;
  batch_number?: string | null;
  manufacture_date?: string | null;
  expiry_date?: string | null;
  medicine_batches?: unknown;
}
export interface MedicineStockVariant {
  id: string;
  catalog_item_id: string;
  store_id?: string;
  name: string;
  price: number;
  stock?: number | null;
  is_available?: boolean | null;
  expiry_date?: string | null;
  manufacture_date?: string | null;
  use_item_dates?: boolean | null;
}
export interface MedicineCartQuantity { itemId: string; variantId?: string; quantity: number }
export interface StockedSubstitute { item: MedicineStockItem; variant?: MedicineStockVariant; remaining: number }
export const localMedicineDay = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
export function knownExpired(date: string | null | undefined, today: string): boolean {
  return !!date && /^\d{4}-\d{2}-\d{2}/.test(date) && date.slice(0, 10) < today;
}
export function remainingMedicineStock(item: MedicineStockItem, variant: MedicineStockVariant | undefined, cart: MedicineCartQuantity[]): number {
  const batches = batchesFromRow(item);
  const sellable = variant ? (knownExpired(effectiveVariantDates(variant, item).expiry_date, localMedicineDay()) ? 0 : item.stock ?? Infinity)
    : batches.length ? Math.min(Number(item.stock ?? Infinity), sellableBatchUnits(batches)) : knownExpired(item.expiry_date, localMedicineDay()) ? 0 : item.stock ?? Infinity;
  const parentRemaining = Number(sellable) - cart.filter(row => row.itemId === item.id).reduce((n, row) => n + row.quantity, 0);
  const variantRemaining = !variant || variant.stock == null ? Infinity : Number(variant.stock) - cart.filter(row => row.itemId === item.id && row.variantId === variant.id).reduce((n, row) => n + row.quantity, 0);
  return Math.max(0, Math.min(parentRemaining, variantRemaining));
}
export function stockedMedicineChoices(items: MedicineStockItem[], variants: MedicineStockVariant[], cart: MedicineCartQuantity[], storeId: string, today = localMedicineDay()): StockedSubstitute[] {
  return items.flatMap(item => {
    if (item.store_id !== storeId || item.is_available === false || item.stock == null || !Number.isFinite(Number(item.stock)) || Number(item.stock) <= 0) return [];
    const skus = variants.filter(v => v.catalog_item_id === item.id && v.store_id === storeId);
    if (skus.length) return skus.flatMap(variant => {
      const date = effectiveVariantDates(variant, item).expiry_date;
      const remaining = remainingMedicineStock(item, variant, cart);
      if (variant.is_available === false || variant.stock == null || !Number.isFinite(Number(variant.stock)) || knownExpired(date, today) || remaining < 1) return [];
      return [{ item, variant, remaining }];
    });
    const remaining = remainingMedicineStock(item, undefined, cart);
    return (batchesFromRow(item).length ? remaining < 1 : knownExpired(item.expiry_date, today) || remaining < 1) ? [] : [{ item, remaining }];
  });
}
export function findStockedSubstitutes(original: MedicineReference, items: MedicineStockItem[], variants: MedicineStockVariant[], cart: MedicineCartQuantity[], storeId: string, today = localMedicineDay()): StockedSubstitute[] {
  const names = new Set(original.substitutes.map(medicineReferenceKey));
  names.delete(medicineReferenceKey(original.name));
  return stockedMedicineChoices(items.filter(item => names.has(medicineReferenceKey(item.name))), variants, cart, storeId, today);
}
export function originalInventoryStatus(name: string, items: MedicineStockItem[], storeId: string): "missing" | "unavailable" {
  return items.some(item => item.store_id === storeId && medicineReferenceKey(item.name) === medicineReferenceKey(name)) ? "unavailable" : "missing";
}
export function confirmedSubstituteChoice(confirmed: boolean, original: MedicineReference, choice: StockedSubstitute, items: MedicineStockItem[], variants: MedicineStockVariant[], cart: MedicineCartQuantity[], storeId: string): StockedSubstitute | undefined {
  if (!confirmed) return undefined;
  return findStockedSubstitutes(original, items, variants, cart, storeId).find(row => row.item.id === choice.item.id && row.variant?.id === choice.variant?.id);
}