import { validateVariantRows, type VariantRow } from "./variants";

export interface VariantDates {
  manufacture_date?: string | null;
  expiry_date?: string | null;
  use_item_dates?: boolean | null;
}

export interface VariantDraft extends VariantDates {
  name: string;
  price: string;
  stock: string;
  barcode: string;
  low_stock_threshold: string;
}

export const EMPTY_VARIANT_DRAFT: VariantDraft = {
  name: "", price: "", stock: "", barcode: "", low_stock_threshold: "",
  manufacture_date: "", expiry_date: "", use_item_dates: true,
};

export function effectiveVariantDates(variant: VariantDates, item: VariantDates): VariantDates {
  return variant.use_item_dates !== false
    ? { manufacture_date: item.manufacture_date, expiry_date: item.expiry_date }
    : { manufacture_date: variant.manufacture_date, expiry_date: variant.expiry_date };
}

export function validateDates(dates: VariantDates): string | null {
  for (const date of [dates.manufacture_date, dates.expiry_date]) {
    if (!date) continue;
    const parsed = new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date)
      return "Enter a valid MFG and expiry date";
  }
  return dates.manufacture_date && dates.expiry_date && dates.expiry_date < dates.manufacture_date
    ? "Expiry date cannot be before MFG date" : null;
}

export function hasVariantDraft(draft: VariantDraft): boolean {
  return [draft.name, draft.price, draft.stock, draft.barcode, draft.low_stock_threshold,
    draft.manufacture_date, draft.expiry_date].some(value => Boolean(value?.trim()));
}

/** Build an immutable save snapshot; both plus and final submission use this. */
export function collectVariantRows(rows: VariantRow[], draft: VariantDraft, basePrice: string, itemDates: VariantDates) {
  const next = [...rows];
  if (hasVariantDraft(draft)) {
    const name = draft.name.trim();
    if (!name) return { rows: next, error: "Enter a variant name" };
    next.push({ name, option_values: { Variant: name }, price: draft.price || basePrice,
      stock: draft.stock || "0", cost_price: "", sku: "", barcode: draft.barcode.trim(),
      low_stock_threshold: draft.low_stock_threshold, use_item_dates: draft.use_item_dates !== false,
      manufacture_date: draft.manufacture_date || "", expiry_date: draft.expiry_date || "" });
  }
  if (!next.length) return { rows: next, error: null };
  const names = next.map(r => r.name.trim().toLowerCase());
  if (names.some(n => !n)) return { rows: next, error: "Enter a variant name" };
  if (new Set(names).size !== names.length) return { rows: next, error: "Two variants have the same name" };
  const error = validateVariantRows(next);
  if (error) return { rows: next, error };
  for (const row of next) {
    const dateError = validateDates(effectiveVariantDates(row, itemDates));
    if (dateError) return { rows: next, error: `${row.name}: ${dateError}` };
  }
  return { rows: next, error: null };
}