/**
 * Configurable label / sticker print settings.
 *
 * A SINGLE geometry function (`resolveLabelLayout`) drives both the on-screen
 * sticker preview and the printed output, so what the user sees in the preview
 * is exactly what the printer produces (same mm box, same paddings, same bar
 * height, same font sizes).
 */

export type LabelPaper =
  | "label-50x25"
  | "label-38x25"
  | "label-100x50"
  | "a4-sheet"
  | "custom";

export interface LabelPrintSettings {
  paper: LabelPaper;
  /** Legacy single margin in mm — used as fallback for marginX/marginY. */
  margin: number;
  /** Horizontal inner margin (mm). */
  marginX?: number;
  /** Vertical inner margin (mm). */
  marginY?: number;
  /** Custom label width in mm (used when paper === "custom"). */
  customWidthMm?: number;
  /** Custom label height in mm (used when paper === "custom"). */
  customHeightMm?: number;
  /** Barcode scale multiplier — raises module width & height together. */
  scale: number;
  /** Show the human-readable code under the graphic. */
  showCode: boolean;
  /** Show the item name under the code. */
  showName: boolean;
  showStoreName?: boolean;
  showQty?: boolean;
  showSku?: boolean;
  showHsn?: boolean;
  showUnit?: boolean;
  showPrice?: boolean;
}

/** Extra optional label lines (key → toggle label). */
export const EXTRA_LABEL_FIELDS = [
  ["showStoreName", "Print store name"],
  ["showQty", "Print quantity"],
  ["showSku", "Print SKU"],
  ["showHsn", "Print HSN"],
  ["showUnit", "Print unit"],
  ["showPrice", "Print price"],
] as const;

export interface LabelItemData {
  name: string;
  barcode: string;
  storeName?: string | null;
  stock?: number | null;
  sku?: string | null;
  hsn?: string | null;
  unit?: string | null;
  price?: number | null;
}

/** Number of meta toggles that are on (each becomes one grid cell). */
export function metaFieldCount(s: LabelPrintSettings): number {
  return [s.showQty, s.showUnit, s.showSku, s.showHsn, s.showPrice].filter(Boolean).length;
}

/** Grid columns for the meta cells: 1, 2 or 3 depending on how many are on. */
export function metaColumns(count: number): number {
  return count <= 1 ? 1 : count <= 4 ? 2 : 3;
}

/** Extra label content (besides barcode/code/name) per settings. */
export function extraLabelLines(s: LabelPrintSettings, d: LabelItemData): { top: string | null; meta: string[]; cols: number } {
  const top = s.showStoreName && d.storeName ? d.storeName : null;
  const parts: string[] = [];
  if (s.showQty && d.stock != null) parts.push(`Qty: ${d.stock}`);
  if (s.showUnit && d.unit) parts.push(`Unit: ${d.unit}`);
  if (s.showSku && d.sku) parts.push(`SKU: ${d.sku}`);
  if (s.showHsn && d.hsn) parts.push(`HSN: ${d.hsn}`);
  if (s.showPrice && d.price != null) parts.push(`MRP: \u20B9${Number(d.price).toFixed(2)}`);
  return { top, meta: parts, cols: metaColumns(parts.length) };
}

export const PAPER_PRESETS: Record<
  LabelPaper,
  { label: string; widthMm: number; heightMm?: number; stickerWidthMm: number }
> = {
  "label-50x25": { label: "Label roll 50 × 25 mm", widthMm: 50, heightMm: 25, stickerWidthMm: 50 },
  "label-38x25": { label: "Label roll 38 × 25 mm", widthMm: 38, heightMm: 25, stickerWidthMm: 38 },
  "label-100x50": { label: "Label roll 100 × 50 mm", widthMm: 100, heightMm: 50, stickerWidthMm: 100 },
  "a4-sheet": { label: "A4 sheet (multiple per page)", widthMm: 210, stickerWidthMm: 45 },
  custom: { label: "Custom size", widthMm: 50, heightMm: 25, stickerWidthMm: 50 },
};

export const DEFAULT_LABEL_SETTINGS: LabelPrintSettings = {
  paper: "custom",
  margin: 2,
  marginX: 2,
  marginY: 1.5,
  customWidthMm: 50,
  customHeightMm: 25,
  scale: 1,
  showCode: true,
  showName: true,
  showStoreName: false,
  showQty: false,
  showSku: false,
  showHsn: false,
  showUnit: false,
  showPrice: false,
};

const STORAGE_KEY = "label_print_settings_v1";

const keyFor = (storeId?: string | null) => (storeId ? `${STORAGE_KEY}:${storeId}` : STORAGE_KEY);

/** Per-store settings (cached on this device). Falls back to defaults. */
export function loadLabelSettings(storeId?: string | null): LabelPrintSettings {
  try {
    const raw = localStorage.getItem(keyFor(storeId));
    if (!raw) return DEFAULT_LABEL_SETTINGS;
    return clampSettings({ ...DEFAULT_LABEL_SETTINGS, ...JSON.parse(raw) });
  } catch {
    return DEFAULT_LABEL_SETTINGS;
  }
}

/** Saves for this store only: device cache + medico_stores.label_print_settings. */
export function saveLabelSettings(settings: LabelPrintSettings, storeId?: string | null): void {
  try {
    localStorage.setItem(keyFor(storeId), JSON.stringify(settings));
  } catch {
    /* storage unavailable */
  }
  if (!storeId) return;
  if (saveTimers[storeId]) clearTimeout(saveTimers[storeId]);
  saveTimers[storeId] = setTimeout(async () => {
    const { supabase } = await import("@/lib/supabase");
    await (supabase as any)
      .from("medico_stores")
      .update({ label_print_settings: settings })
      .eq("id", storeId);
  }, 500);
}
const saveTimers: Record<string, ReturnType<typeof setTimeout>> = {};

/** Pulls this store's saved settings from the database (if the column exists). */
export async function syncLabelSettingsFromDb(storeId: string): Promise<LabelPrintSettings | null> {
  try {
    const { supabase } = await import("@/lib/supabase");
    const { data, error } = await (supabase as any)
      .from("medico_stores")
      .select("label_print_settings")
      .eq("id", storeId)
      .maybeSingle();
    if (error || !data?.label_print_settings) return null;
    const s = clampSettings({ ...DEFAULT_LABEL_SETTINGS, ...data.label_print_settings });
    try { localStorage.setItem(keyFor(storeId), JSON.stringify(s)); } catch { /* ignore */ }
    return s;
  } catch {
    return null;
  }
}

const num = (v: unknown, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export function clampSettings(s: LabelPrintSettings): LabelPrintSettings {
  // Only custom sizes are offered now; presets map onto custom dimensions.
  if (s.paper !== "custom") {
    const pr = PAPER_PRESETS[s.paper];
    s = { ...s, paper: "custom", customWidthMm: s.customWidthMm ?? pr?.widthMm ?? 50, customHeightMm: s.customHeightMm ?? pr?.heightMm ?? 25 };
  }
  const margin = Math.min(15, Math.max(0, num(s.margin, 2)));
  const width = Math.min(300, Math.max(15, num(s.customWidthMm, 50)));
  const height = Math.min(300, Math.max(10, num(s.customHeightMm, 25)));
  return {
    ...s,
    margin,
    marginX: Math.min(Math.max(width / 2 - 3, 0), Math.max(0, num(s.marginX, margin))),
    marginY: Math.min(Math.max(height / 2 - 2, 0), Math.max(0, num(s.marginY, Math.min(margin, 3)))),
    customWidthMm: width,
    customHeightMm: height,
    scale: Math.min(2, Math.max(0.6, num(s.scale, 1))),
  };
}

export interface LabelLayout {
  /** True for roll labels (one physical label per page). */
  isRoll: boolean;
  /** Physical label width in mm. */
  labelWmm: number;
  /** Physical label height in mm. */
  labelHmm: number;
  /** Inner paddings in mm. */
  padXmm: number;
  padYmm: number;
  /** Height reserved for the bars, in mm. */
  barMm: number;
  /** Font sizes in pt. */
  codePt: number;
  namePt: number;
  /** jsbarcode geometry. */
  moduleWidth: number;
  barPixelHeight: number;
  quietZone: number;
  /** Page setup for @page. */
  pageSize: string;
  pageMargin: string;
}

/** Single source of truth for preview + print geometry. */
export function resolveLabelLayout(input: LabelPrintSettings): LabelLayout {
  const s = clampSettings(input);
  const preset = PAPER_PRESETS[s.paper] ?? PAPER_PRESETS["label-50x25"];
  const isCustom = s.paper === "custom";
  const isRoll = isCustom || !!preset.heightMm;

  const labelWmm = isCustom
    ? (s.customWidthMm as number)
    : isRoll
      ? preset.widthMm
      : preset.stickerWidthMm;
  const labelHmm = isCustom ? (s.customHeightMm as number) : (preset.heightMm ?? 25);

  const padXmm = Math.min(s.marginX ?? s.margin, labelWmm / 2 - 2);
  const padYmm = Math.min(s.marginY ?? Math.min(s.margin, 3), labelHmm / 2 - 1.5);

  const codePt = +(6.5 * s.scale).toFixed(1);
  const namePt = +(5.5 * s.scale).toFixed(1);
  // ~0.42mm of height per pt of text (font size + leading), per visible line.
  const metaCount = metaFieldCount(s);
  const metaRows = metaCount ? Math.ceil(metaCount / metaColumns(metaCount)) : 0;
  const textMm = (s.showCode ? codePt * 0.42 : 0) + (s.showName ? namePt * 0.42 : 0)
    + (s.showStoreName ? namePt * 0.42 : 0) + metaRows * namePt * 0.42;
  const barMm = Math.max(4, +(labelHmm - padYmm * 2 - textMm - 0.6).toFixed(2));

  const base = labelWmm >= 100 ? 3 : labelWmm >= 50 ? 2 : 1.6;
  const moduleWidth = Math.max(1.2, +(base * s.scale).toFixed(2));

  return {
    isRoll,
    labelWmm,
    labelHmm,
    padXmm: Math.max(0, +padXmm.toFixed(2)),
    padYmm: Math.max(0, +padYmm.toFixed(2)),
    barMm,
    codePt,
    namePt,
    moduleWidth,
    barPixelHeight: Math.round(Math.max(30, barMm * 4)),
    /** Quiet zone in modules, per CODE128 spec (min 10). */
    quietZone: Math.round(10 * moduleWidth),
    pageSize: isRoll ? `${labelWmm}mm ${labelHmm}mm` : "A4 portrait",
    pageMargin: isRoll ? "0" : `${s.margin}mm`,
  };
}

/** Barcode graphic geometry (kept for existing callers). */
export function barcodeGeometry(s: LabelPrintSettings) {
  const l = resolveLabelLayout(s);
  return { width: l.moduleWidth, height: l.barPixelHeight, margin: l.quietZone };
}

/**
 * Print stylesheet for the sticker sheet.
 *
 * Cross-browser notes:
 * - `@page { margin: 0 }` is what removes the browser header/footer bands
 *   (date, page title, URL, page number) in Chrome, Edge and Firefox.
 * - both `break-*` and legacy `page-break-*` properties are emitted so Safari
 *   and Firefox paginate one label per page as well.
 */
export function labelPrintCss(s: LabelPrintSettings, scopeSelector = ""): string {
  const l = resolveLabelLayout(s);
  const sc = scopeSelector;

  const sheet = l.isRoll
    ? `${sc} .sheet { display: block; }`
    : `${sc} .sheet { display: flex; flex-wrap: wrap; gap: 2mm; align-content: flex-start; }`;

  return `
    @page { size: ${l.pageSize}; margin: ${l.pageMargin}; }
    ${sc} *, ${sc} *::before, ${sc} *::after { box-sizing: border-box; }
    ${sc ? "" : `html, body { margin: 0 !important; padding: 0 !important; background: #fff; }`}
    ${sc} { font-family: Arial, Helvetica, sans-serif; color: #000; background: #fff;
      -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    ${sheet}
    ${sc} .sticker {
      width: ${l.labelWmm}mm; height: ${l.labelHmm}mm;
      padding: ${l.padYmm}mm ${l.padXmm}mm;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      overflow: hidden; text-align: center; line-height: 1;
      break-inside: avoid; page-break-inside: avoid;
      ${l.isRoll ? "break-after: page; page-break-after: always;" : ""}
    }
    ${l.isRoll ? `${sc} .sticker:last-child { break-after: auto; page-break-after: auto; }` : ""}
    ${sc} .bc { width: 100%; height: ${l.barMm}mm; }
    ${sc} .bc svg { width: 100%; height: 100%; display: block; shape-rendering: crispEdges; }
    ${sc} .code { font-size: ${l.codePt}pt; font-weight: 700; letter-spacing: 0.2px;
      margin-top: 0.4mm; width: 100%; white-space: nowrap; overflow: hidden; }
    ${sc} .name { font-size: ${l.namePt}pt; margin-top: 0.3mm; width: 100%;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    ${sc} .store { font-size: ${l.namePt}pt; font-weight: 700; margin-bottom: 0.3mm; width: 100%;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    ${sc} .meta { font-size: ${l.namePt}pt; margin-top: 0.3mm; width: 100%;
      display: grid; column-gap: 1mm; row-gap: 0.2mm; }
    ${sc} .meta > div { white-space: nowrap; overflow: hidden; text-overflow: clip; min-width: 0; }
  `;
}

/** Legacy standalone-document variant (kept for callers printing a full HTML doc). */
export function labelPrintCssStandalone(s: LabelPrintSettings): string {
  return labelPrintCss(s, "");
}
