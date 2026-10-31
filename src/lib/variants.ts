// Shared helpers for product variants (size / colour / weight …).
// Each variant is one sellable SKU with its own stock, price, barcode.

export interface VariantOption { name: string; values: string[] }

export interface VariantRow {
  id?: string;
  option_values: Record<string, string>;
  name: string;
  price: string;
  cost_price: string;
  stock: string;
  barcode: string;
  sku: string;
  low_stock_threshold: string;
  manufacture_date?: string | null;
  expiry_date?: string | null;
  use_item_dates?: boolean | null;
}

export const MAX_VARIANT_OPTIONS = 3;

export const VARIANT_PRESETS: { label: string; option: VariantOption }[] = [
  { label: "Clothing sizes", option: { name: "Size", values: ["XS", "S", "M", "L", "XL", "XXL"] } },
  { label: "Shoe sizes", option: { name: "Size", values: ["6", "7", "8", "9", "10", "11"] } },
  { label: "Weight", option: { name: "Weight", values: ["100 g", "200 g", "500 g", "1 kg"] } },
  { label: "Volume", option: { name: "Volume", values: ["250 ml", "500 ml", "1 L"] } },
  { label: "Colour", option: { name: "Colour", values: ["Black", "White", "Red", "Blue"] } },
];

/** Clean options: trim, drop empties/duplicates, cap at MAX_VARIANT_OPTIONS. */
export const normalizeOptions = (options: VariantOption[]): VariantOption[] => {
  const seen = new Set<string>();
  return options
    .map(o => {
      const vals: string[] = [];
      const vs = new Set<string>();
      for (const v of o.values) {
        const t = v.trim();
        if (t && !vs.has(t.toLowerCase())) { vs.add(t.toLowerCase()); vals.push(t); }
      }
      return { name: o.name.trim(), values: vals };
    })
    .filter(o => {
      if (!o.name || o.values.length === 0 || seen.has(o.name.toLowerCase())) return false;
      seen.add(o.name.toLowerCase());
      return true;
    })
    .slice(0, MAX_VARIANT_OPTIONS);
};

/** Every combination of option values, in option order. */
export const buildCombinations = (options: VariantOption[]): Record<string, string>[] => {
  const opts = normalizeOptions(options);
  if (opts.length === 0) return [];
  return opts.reduce<Record<string, string>[]>(
    (acc, opt) => acc.flatMap(combo => opt.values.map(v => ({ ...combo, [opt.name]: v }))),
    [{}],
  );
};

export const variantLabel = (values: Record<string, string>, options?: VariantOption[]): string => {
  const order = options ? normalizeOptions(options).map(o => o.name) : Object.keys(values);
  return order.map(k => values[k]).filter(Boolean).join(" / ");
};

const comboKey = (values: Record<string, string>) =>
  Object.keys(values).sort().map(k => `${k.toLowerCase()}=${values[k].toLowerCase()}`).join("|");

/** Rebuild rows for new options, keeping data already entered for matching combinations. */
export const syncVariantRows = (
  options: VariantOption[],
  existing: VariantRow[],
  defaults: { price: string; cost_price?: string },
): VariantRow[] => {
  const byKey = new Map(existing.map(r => [comboKey(r.option_values), r]));
  return buildCombinations(options).map(values => {
    const prev = byKey.get(comboKey(values));
    const name = variantLabel(values, options);
    return prev
      ? { ...prev, option_values: values, name }
      : { option_values: values, name, price: defaults.price, cost_price: defaults.cost_price ?? "", stock: "", barcode: "", sku: "", low_stock_threshold: "" };
  });
};

export const totalVariantStock = (variants: { stock?: number | string | null }[]): number =>
  variants.reduce((sum, v) => sum + (Number(v.stock) > 0 ? Number(v.stock) : 0), 0);

export type VariantStockState = "out" | "low" | "ok" | "untracked";
export const variantStockState = (stock: number | null | undefined, threshold: number): VariantStockState => {
  if (stock == null) return "untracked";
  if (stock <= 0) return "out";
  if (stock <= threshold) return "low";
  return "ok";
};

export interface VariantStockRecord {
  id: string;
  name: string;
  stock?: number | null;
  low_stock_threshold?: number | null;
}

/** Blank thresholds inherit the inventory default; zero means alert only when sold out. */
export const variantThreshold = (value: number | null | undefined, fallback: number): number =>
  value != null && Number.isFinite(value) && value >= 0 ? value : fallback;

/** Alert on the specific SKU, even when its parent product has plenty of stock. */
export const getVariantStockAlerts = (
  items: { id: string; name: string; category_id: string }[],
  variantsByItem: Record<string, VariantStockRecord[]>,
  defaultThreshold: number,
) => items.flatMap(item => (variantsByItem[item.id] || []).flatMap(variant => {
  const threshold = variantThreshold(variant.low_stock_threshold, defaultThreshold);
  const state = variantStockState(variant.stock, threshold);
  if (state !== "low" && state !== "out") return [];
  return [{ itemId: item.id, itemName: item.name, categoryId: item.category_id,
    variantId: variant.id, variantName: variant.name, stock: variant.stock ?? 0, threshold, state }];
})).sort((a, b) => (a.state === "out" ? 0 : 1) - (b.state === "out" ? 0 : 1) || a.stock - b.stock || a.itemName.localeCompare(b.itemName));

/** Validate rows before saving; returns an error message or null. */
export const validateVariantRows = (rows: VariantRow[]): string | null => {
  if (rows.length === 0) return "Add at least one variant value";
  for (const r of rows) {
    if (r.price === "" || !(Number(r.price) >= 0)) return `Enter a price for ${r.name}`;
    if (r.stock === "" || !(Number(r.stock) >= 0)) return `Enter stock for ${r.name}`;
    if (r.low_stock_threshold !== "" && (!Number.isInteger(Number(r.low_stock_threshold)) || Number(r.low_stock_threshold) < 0)) return `Enter a non-negative whole-number low-stock threshold for ${r.name}`;
  }
  const codes = rows.map(r => r.barcode.trim().toUpperCase()).filter(Boolean);
  if (new Set(codes).size !== codes.length) return "Two variants have the same barcode";
  return null;
};

/** Size × colour grid for garment-style stock views. */
export const buildStockMatrix = (
  variants: { option_values?: Record<string, string> | null; stock?: number | null }[],
  rowOption: string,
  colOption: string,
) => {
  const rows: string[] = [];
  const cols: string[] = [];
  const cells: Record<string, number> = {};
  for (const v of variants) {
    const r = v.option_values?.[rowOption];
    const c = v.option_values?.[colOption];
    if (!r || !c) continue;
    if (!rows.includes(r)) rows.push(r);
    if (!cols.includes(c)) cols.push(c);
    cells[`${r}::${c}`] = (cells[`${r}::${c}`] ?? 0) + (Number(v.stock) || 0);
  }
  return { rows, cols, cells };
};
