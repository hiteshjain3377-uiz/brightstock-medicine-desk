import { round2 } from "./money";

/** Pack/loose packaging for medicines. Stock is always stored in whole BASE units. */
export const BASE_UNITS = ["Tablet", "Capsule", "Bottle", "Vial", "Ampoule", "Tube", "Sachet", "Piece", "Pair", "Roll", "Inhaler", "Patch", "Suppository", "Jar", "Bag", "Others"] as const;
export const PACK_UNITS = ["Strip", "Packet", "Box", "Carton", "Bottle", "Pack", "Others"] as const;
export const CONTENT_UNITS = ["ml", "gm", "mg", "l", "kg"] as const;

export interface Packaging {
  base_unit: string;
  pack_unit: string;
  units_per_pack: number;
  packs_per_box: number | null;
  content_size_value: number | null;
  content_size_unit: string | null;
  allow_loose_sale: boolean;
}

export interface PackagingPreset { base_unit: string; pack_unit: string; units_per_pack: number; allow_loose_sale: boolean; content_size_unit: string | null; alt_base?: string[] }

const P = (base_unit: string, pack_unit: string, units_per_pack: number, allow_loose_sale: boolean, content_size_unit: string | null = null, alt_base?: string[]): PackagingPreset =>
  ({ base_unit, pack_unit, units_per_pack, allow_loose_sale, content_size_unit, alt_base });

const PRESETS: Record<string, PackagingPreset> = {
  tablet: P("Tablet", "Strip", 10, true),
  capsule: P("Capsule", "Strip", 10, true),
  patch: P("Patch", "Packet", 5, true),
  suppository: P("Suppository", "Strip", 5, false),
  syrup: P("Bottle", "Carton", 1, false, "ml"),
  suspension: P("Bottle", "Carton", 1, false, "ml"),
  solution: P("Bottle", "Carton", 1, false, "ml"),
  emulsion: P("Bottle", "Carton", 1, false, "ml"),
  lotion: P("Bottle", "Carton", 1, false, "ml"),
  drop: P("Bottle", "Box", 1, false, "ml"),
  spray: P("Bottle", "Box", 1, false, "ml"),
  cream: P("Tube", "Box", 1, false, "gm"),
  ointment: P("Tube", "Box", 1, false, "gm"),
  gel: P("Tube", "Box", 1, false, "gm"),
  injection: P("Vial", "Box", 10, true, "ml", ["Ampoule"]),
  infusion: P("Bottle", "Carton", 1, false, "ml", ["Bag"]),
  inhaler: P("Inhaler", "Box", 1, false),
  powder: P("Sachet", "Box", 10, true, "gm", ["Bottle", "Jar"]),
  granules: P("Sachet", "Box", 10, true, "gm", ["Bottle", "Jar"]),
};

/** Preset for a category name; null for Other/None/custom categories. */
export function presetForCategory(name: string | null | undefined): PackagingPreset | null {
  return PRESETS[String(name ?? "").trim().toLowerCase()] ?? null;
}

export const DEFAULT_PACKAGING: Packaging = { base_unit: "Piece", pack_unit: "Box", units_per_pack: 1, packs_per_box: null, content_size_value: null, content_size_unit: null, allow_loose_sale: false };

/** Category selection is pure: never prompt inside a React state updater or replace custom packing. */
export function applyMedicineCategory<T extends { category_id: string; packaging_touched: boolean; base_unit: string }>(draft: T, categoryId: string, categoryName?: string): T {
  const next = { ...draft, category_id: categoryId };
  if (draft.packaging_touched && draft.base_unit) return next;
  const preset = presetForCategory(categoryName) ?? DEFAULT_PACKAGING;
  return {
    ...next, base_unit: preset.base_unit, pack_unit: preset.pack_unit,
    units_per_pack: String(preset.units_per_pack), allow_loose_sale: preset.allow_loose_sale,
    content_size_unit: preset.content_size_unit ?? "", packs_per_box: "", packaging_touched: false,
    purchase_unit: preset.base_unit,
    stock_mode: preset.units_per_pack > 1 ? "pack" : "loose",
  };
}

const posInt = (v: unknown, fallback: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 1 ? n : fallback; };

/** Reads packaging from a saved row; rows without it behave as 1 unit per pack, loose off. */
export function packagingFromRow(row: Record<string, any> | null | undefined): Packaging {
  if (!row) return { ...DEFAULT_PACKAGING };
  return {
    base_unit: row.base_unit || DEFAULT_PACKAGING.base_unit,
    pack_unit: row.pack_unit || DEFAULT_PACKAGING.pack_unit,
    units_per_pack: posInt(row.units_per_pack, 1),
    packs_per_box: row.packs_per_box == null ? null : posInt(row.packs_per_box, 1),
    content_size_value: row.content_size_value == null || row.content_size_value === "" ? null : Number(row.content_size_value),
    content_size_unit: row.content_size_unit || null,
    allow_loose_sale: row.allow_loose_sale === true && posInt(row.units_per_pack, 1) > 1,
  };
}

export const hasPackaging = (row: Record<string, any> | null | undefined) => !!row && !!row.base_unit;

export type StockEntryMode = "box" | "pack" | "loose";

/** Converts an entered quantity to whole base units. */
export function toBaseUnits(qty: number, mode: StockEntryMode, p: Pick<Packaging, "units_per_pack" | "packs_per_box">): number {
  const q = Math.max(0, Math.floor(Number(qty) || 0));
  if (mode === "loose") return q;
  if (mode === "box") return q * (p.packs_per_box || 1) * p.units_per_pack;
  return q * p.units_per_pack;
}

/** Simple English plural for unit labels. */
export function unitLabel(unit: string, n: number): string {
  if (n === 1) return unit;
  if (/(x|ch|sh|s)$/i.test(unit)) return `${unit}es`;
  return `${unit}s`;
}

/** "7 Strips + 6 Tablets" (loose on) or "12 Bottles". */
export function formatStock(baseUnits: number | null | undefined, p: Packaging): string {
  if (baseUnits == null) return "∞ Unlimited";
  const total = Math.max(0, Math.floor(baseUnits));
  if (p.units_per_pack <= 1) return `${total} ${unitLabel(p.base_unit, total)}`;
  const packs = Math.floor(total / p.units_per_pack);
  const loose = total % p.units_per_pack;
  if (!p.allow_loose_sale && loose === 0) return `${packs} ${unitLabel(p.pack_unit, packs)}`;
  const parts = [];
  if (packs || !loose) parts.push(`${packs} ${unitLabel(p.pack_unit, packs)}`);
  if (loose) parts.push(`${loose} ${unitLabel(p.base_unit, loose)}`);
  return parts.join(" + ");
}

/** Per-unit price derived from pack MRP (never stored). */
export const unitPrice = (packPrice: number, unitsPerPack: number) => (Number(packPrice) || 0) / Math.max(1, unitsPerPack);

/** Base-unit price derived from a pack price, rounded to paisa (e.g. ₹30 per strip of 10 = ₹3.00 per tablet). */
export const basePriceFromPack = (packPrice: number, unitsPerPack: number) => round2(unitPrice(packPrice, unitsPerPack));

export const formatINR = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Plain-language preview, e.g. "8 Strips = 80 Tablets in stock. ₹30.00 per Strip, ₹3.00 per Tablet." */
export function packagingPreview(baseUnits: number, packPrice: number | null, p: Packaging): string {
  const packs = p.units_per_pack > 0 ? baseUnits / p.units_per_pack : 0;
  const stockText = p.units_per_pack > 1
    ? `${formatStock(baseUnits, p)} = ${baseUnits} ${unitLabel(p.base_unit, baseUnits)} in stock.`
    : `${baseUnits} ${unitLabel(p.base_unit, baseUnits)} in stock.`;
  void packs;
  if (packPrice == null || !Number.isFinite(packPrice)) return stockText;
  const priceText = `${formatINR(packPrice)} per ${p.units_per_pack > 1 ? p.pack_unit : p.base_unit}`;
  const loose = p.allow_loose_sale && p.units_per_pack > 1 ? `, ${formatINR(unitPrice(packPrice, p.units_per_pack))} per ${p.base_unit}` : "";
  return `${stockText} ${priceText}${loose}.`;
}

/** Columns written to the catalog row. */
export function packagingPayload(p: Packaging) {
  return {
    base_unit: p.base_unit, pack_unit: p.pack_unit, units_per_pack: Math.max(1, Math.floor(p.units_per_pack)),
    packs_per_box: p.packs_per_box ? Math.floor(p.packs_per_box) : null,
    content_size_value: p.content_size_value, content_size_unit: p.content_size_value == null ? null : p.content_size_unit,
    allow_loose_sale: p.allow_loose_sale && p.units_per_pack > 1,
  };
}

/** POS line pricing: pack = MRP; loose = MRP / units_per_pack per unit. */
export function linePrice(packPrice: number, mode: "pack" | "loose", p: Pick<Packaging, "units_per_pack">): number {
  return mode === "loose" ? round2(unitPrice(packPrice, p.units_per_pack)) : Number(packPrice) || 0;
}

/** Base units consumed by selling `qty` in the given mode. */
export const baseUnitsForSale = (qty: number, mode: "pack" | "loose", p: Pick<Packaging, "units_per_pack">) =>
  mode === "loose" ? qty : qty * p.units_per_pack;

/** When pack size changes on an item with stock, keep base units unchanged (default). */
export function rescaleStock(baseUnits: number, _oldPer: number, _newPer: number, keepBase = true): number {
  return keepBase ? baseUnits : Math.floor(baseUnits / Math.max(1, _oldPer)) * Math.max(1, _newPer);
}

/** Extra pack sizes sold from the same loose-unit stock, e.g. a strip of 15 alongside the strip of 10. */
export interface PackOption { units: number; price: number; label: string }

export function packOptionsFromRow(row: Record<string, any> | null | undefined): PackOption[] {
  const raw = row?.pack_options;
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : [];
  const seen = new Set<number>();
  return (Array.isArray(list) ? list : []).map((o: any) => ({
    units: Math.floor(Number(o?.units)), price: Number(o?.price), label: String(o?.label ?? "").trim(),
  })).filter(o => Number.isFinite(o.units) && o.units >= 2 && Number.isFinite(o.price) && o.price >= 0 && !seen.has(o.units) && (seen.add(o.units), true));
}

/** Sell mode for a cart line: main pack, loose units, or an extra pack size ("alt:15"). */
export type SellMode = "pack" | "loose" | `alt:${number}`;

export const altMode = (units: number): SellMode => `alt:${Math.floor(units)}`;
const altUnits = (mode: string) => (mode.startsWith("alt:") ? Math.floor(Number(mode.slice(4))) : NaN);

export interface SellChoice { mode: SellMode; label: string; units: number; price: number }

/** All ways a medicine can be sold. Extra sizes equal to the main pack are ignored. */
export function sellChoices(packPrice: number, p: Packaging, options: PackOption[]): SellChoice[] {
  const per = Math.max(1, p.units_per_pack);
  const out: SellChoice[] = [{ mode: "pack", label: per > 1 ? `${p.pack_unit} of ${per}` : p.base_unit, units: per, price: Number(packPrice) || 0 }];
  for (const o of options) if (o.units !== per) out.push({ mode: altMode(o.units), label: o.label || `${p.pack_unit} of ${o.units}`, units: o.units, price: o.price });
  if (p.allow_loose_sale && per > 1) out.push({ mode: "loose", label: `Loose ${p.base_unit}`, units: 1, price: linePrice(packPrice, "loose", p) });
  return out;
}

/** Resolves a sell mode; unknown extra sizes fall back to the main pack. */
export function resolveSellChoice(mode: string | undefined, packPrice: number, p: Packaging, options: PackOption[]): SellChoice {
  const choices = sellChoices(packPrice, p, options);
  if (mode && !Number.isNaN(altUnits(mode))) return choices.find(c => c.mode === mode) ?? choices[0];
  return choices.find(c => c.mode === (mode ?? "pack")) ?? choices[0];
}

export const packOptionsPayload = (options: PackOption[]) => ({ pack_options: packOptionsFromRow({ pack_options: options }) });
