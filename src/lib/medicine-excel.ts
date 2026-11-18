import * as XLSX from "xlsx";
import { BASE_UNITS, PACK_UNITS, CONTENT_UNITS, DEFAULT_PACKAGING, packagingFromRow, packagingPayload, presetForCategory, toBaseUnits, packOptionsFromRow, type StockEntryMode } from "./medicine-packaging";
import { MEDICINE_CATEGORIES } from "./medicine-categories";
import { MEDICINE_UNITS } from "./medicine-inventory";
import { validateNewMedicineDates } from "./medicine-entry-validation";
import { minimumStockError, canEnableMedicine } from "./medicine-low-stock";

export const MEDICINE_EXCEL_HEADERS = ["Medicine Name", "Category", "Manufacturer", "Rack / Location", "Base Unit", "Pack Unit", "Units per Pack", "Packs per Box", "Content Size", "Content Unit", "Allow Loose Sale", "Add Stock As", "Stock Quantity", "MRP per Pack / Unit", "Minimum Stock", "Minimum Stock Unit", "Barcode", "HSN Code", "GST Rate", "SKU", "Batch Number", "MFG Date", "Expiry Date", "Purchase Unit", "Available", "Description", "Extra Pack Sizes (JSON)", "Saved Batches (JSON)"];
type Row = Record<string, unknown>;
const text = (v: unknown) => v == null ? "" : String(v).trim();
const value = (r: Row, ...keys: string[]) => keys.map(k => r[k]).find(v => text(v) !== "");
const mode = (s: string): StockEntryMode | undefined => ({ units: "loose", loose: "loose", pack: "pack", packs: "pack", box: "box", boxes: "box" } as Record<string, StockEntryMode>)[s.toLowerCase()];
const boolean = (v: unknown) => ["yes", "true", "1"].includes(text(v).toLowerCase()) ? true : ["no", "false", "0"].includes(text(v).toLowerCase()) ? false : undefined;
function date(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "number") { const d = XLSX.SSF.parse_date_code(v); return d ? `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}` : text(v); }
  return text(v);
}

export function parseMedicineExcelRow(row: Row) {
  const errors: string[] = [];
  const name = text(value(row, "Medicine Name", "Item Name"));
  const categoryName = text(row.Category);
  if (!name) errors.push("Medicine Name is required");
  if (!categoryName) errors.push("Category is required");
  const number = (label: string, raw: unknown, required = false, whole = false, min = 0): number | null => {
    if (!text(raw)) { if (required) errors.push(`${label} is required`); return null; }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < min || (whole && !Number.isInteger(n))) { errors.push(`${label} must be ${whole ? "a whole number" : "a number"} of ${min} or more`); return null; }
    return n;
  };
  const preset = presetForCategory(categoryName) ?? DEFAULT_PACKAGING;
  const base_unit = text(row["Base Unit"]) || preset.base_unit;
  const pack_unit = text(row["Pack Unit"]) || preset.pack_unit;
  if (!(BASE_UNITS as readonly string[]).includes(base_unit)) errors.push("Invalid Base Unit");
  if (!(PACK_UNITS as readonly string[]).includes(pack_unit)) errors.push("Invalid Pack Unit");
  const units_per_pack = number("Units per Pack", value(row, "Units per Pack") ?? preset.units_per_pack, true, true, 1) ?? 1;
  const packs_per_box = number("Packs per Box", row["Packs per Box"], false, true, 1);
  const content_size_value = number("Content Size", row["Content Size"], false, false, 0.000001);
  const content_size_unit = text(row["Content Unit"]) || (content_size_value != null ? preset.content_size_unit : "");
  if (content_size_value != null && !(CONTENT_UNITS as readonly string[]).includes(content_size_unit || "")) errors.push("Content Unit is required and must be ml, gm, mg, l or kg");
  const loose = boolean(row["Allow Loose Sale"]);
  if (text(row["Allow Loose Sale"]) && loose === undefined) errors.push("Allow Loose Sale must be Yes or No");
  const p = { base_unit, pack_unit, units_per_pack, packs_per_box, content_size_value, content_size_unit: content_size_unit || null, allow_loose_sale: loose ?? preset.allow_loose_sale };
  const stockMode = mode(text(row["Add Stock As"]) || "Units");
  if (!stockMode) errors.push("Add Stock As must be Units, Packs or Boxes");
  const qty = number("Stock Quantity", value(row, "Stock Quantity", "Stock"), true, true);
  const stock = toBaseUnits(qty ?? 0, stockMode ?? "loose", p);
  const price = number("MRP per Pack / Unit", value(row, "MRP per Pack / Unit", "Price"), true);
  const minimum = text(row["Minimum Stock"]);
  const minimumError = minimumStockError(minimum);
  if (minimumError) errors.push(minimumError);
  const minimumMode = mode(text(row["Minimum Stock Unit"]) || "Units");
  if (!minimumMode) errors.push("Minimum Stock Unit must be Units, Packs or Boxes");
  const batch_number = text(row["Batch Number"]);
  const expiry_date = date(row["Expiry Date"]);
  const manufacture_date = date(row["MFG Date"]);
  const dateError = validateNewMedicineDates({ batch_number, expiry_date, manufacture_date, batches: [] });
  if (dateError) errors.push(dateError);
  const gst_rate = number("GST Rate", row["GST Rate"]);
  if (gst_rate != null && gst_rate > 100) errors.push("GST Rate cannot exceed 100");
  const purchase_unit = text(row["Purchase Unit"]);
  if (purchase_unit && !MEDICINE_UNITS.some(u => u.value === purchase_unit)) errors.push("Purchase Unit must be pcs, pair, pack or others");
  let pack_options: ReturnType<typeof packOptionsFromRow> = [];
  let medicine_batches = [{ id: crypto.randomUUID(), batch_number: batch_number.toUpperCase(), expiry_date, qty: stock, mrp: price, price_units: units_per_pack, manufacture_date: manufacture_date || null, status: "active" }];
  for (const [key, kind] of [["Extra Pack Sizes (JSON)", "packs"], ["Saved Batches (JSON)", "batches"]]) {
    if (!text(row[key])) continue;
    try {
      const list = JSON.parse(text(row[key]));
      if (!Array.isArray(list)) throw new Error();
      if (kind === "packs") {
        pack_options = packOptionsFromRow({ pack_options: list });
        if (pack_options.length !== list.length || list.some(o => !Number.isInteger(Number(o.units)))) throw new Error();
      } else {
        if (list.some(b => !b || !text(b.batch_number) || !Number.isInteger(Number(b.qty)) || Number(b.qty) < 0 || validateNewMedicineDates({ batch_number: text(b.batch_number), expiry_date: text(b.expiry_date), manufacture_date: "", batches: [] }))) throw new Error();
        if (list.reduce((sum, b) => sum + Number(b.qty), 0) !== stock) throw new Error();
        medicine_batches = list.map(b => ({ ...b, id: text(b.id) || crypto.randomUUID(), qty: Number(b.qty) }));
      }
    } catch { errors.push(`${key} is invalid${kind === "batches" ? " or batch quantities do not match stock" : ""}`); }
  }
  const requestedAvailable = boolean(row.Available);
  if (text(row.Available) && requestedAvailable === undefined) errors.push("Available must be Yes or No");
  const payload = { name, price, stock, manufacturer: text(row.Manufacturer) || null, rack_location: text(row["Rack / Location"]) || null,
    ...packagingPayload(p), minimum_stock: minimum ? Number(minimum) : null, minimum_stock_unit: minimumMode ?? "loose",
    batch_number, expiry_date, manufacture_date: manufacture_date || null, medicine_batches, pack_options,
    barcode: text(row.Barcode) || null, hsn_code: text(row["HSN Code"]) || null, sku: text(row.SKU) || null, gst_rate,
    purchase_unit: purchase_unit || null, description: text(row.Description) || null, is_available: false };
  payload.is_available = requestedAvailable !== false && canEnableMedicine(payload);
  return { categoryName, itemName: name, errors, payload };
}

export function medicineExcelExportRow(item: Record<string, any>, category: string): Row {
  const p = packagingFromRow(item.packaging ?? item);
  return { "Medicine Name": item.name, Category: category, Manufacturer: item.manufacturer ?? "", "Rack / Location": item.rack_location ?? "",
    "Base Unit": p.base_unit, "Pack Unit": p.pack_unit, "Units per Pack": p.units_per_pack, "Packs per Box": p.packs_per_box ?? "",
    "Content Size": p.content_size_value ?? "", "Content Unit": p.content_size_unit ?? "", "Allow Loose Sale": p.allow_loose_sale ? "Yes" : "No",
    "Add Stock As": "Units", "Stock Quantity": item.stock, "MRP per Pack / Unit": item.price,
    "Minimum Stock": item.minimum_stock ?? "", "Minimum Stock Unit": item.minimum_stock_unit === "box" ? "Boxes" : item.minimum_stock_unit === "pack" ? "Packs" : "Units",
    Barcode: item.barcode ?? "", "HSN Code": item.hsn_code ?? "", "GST Rate": item.gst_rate ?? "", SKU: item.sku ?? "",
    "Batch Number": item.batch_number ?? "", "MFG Date": item.manufacture_date ?? "", "Expiry Date": item.expiry_date ?? "",
    "Purchase Unit": item.purchase_unit ?? "", Available: item.is_available ? "Yes" : "No", Description: item.description ?? "",
    "Extra Pack Sizes (JSON)": item.pack_options?.length ? JSON.stringify(item.pack_options) : "",
    "Saved Batches (JSON)": Array.isArray(item.medicine_batches) && item.medicine_batches.length ? JSON.stringify(item.medicine_batches) : "" };
}

export function medicineExcelWorkbook(rows: Row[] = []) {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.json_to_sheet(rows, { header: MEDICINE_EXCEL_HEADERS });
  sheet["!cols"] = MEDICINE_EXCEL_HEADERS.map(h => ({ wch: h.includes("JSON") ? 45 : Math.max(18, h.length + 2) }));
  XLSX.utils.book_append_sheet(workbook, sheet, "Medicines");
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ["Field", "Options / Rules"], ["Category", MEDICINE_CATEGORIES.join(", ") + "; custom categories are also accepted"],
    ["Required", "Medicine Name, Category, Stock Quantity, MRP per Pack / Unit, Batch Number, Expiry Date"],
    ["Base Unit", BASE_UNITS.join(", ")], ["Pack Unit", PACK_UNITS.join(", ")], ["Content Unit", CONTENT_UNITS.join(", ")],
    ["Add Stock As / Minimum Stock Unit", "Units, Packs, Boxes; stock is converted to whole base units"],
    ["Dates", "YYYY-MM-DD or Excel dates; MFG Date is optional"], ["Allow Loose Sale / Available", "Yes or No; zero/expired stock cannot be enabled"],
    ["Minimum Stock", "Optional whole number; blank uses the inventory alert default"], ["Purchase Unit", "pcs, pair, pack, others (optional)"],
    ["MRP per Pack / Unit", "Price of the main pack (or one base unit when Units per Pack is 1)"],
    ["Units per Pack", "Positive whole number; blank uses category packing default"],
    ["Extra Pack Sizes (JSON)", '[{"units":15,"price":45,"label":"Strip of 15"}] (optional)'],
    ["Saved Batches (JSON)", "Optional exported batch history; quantities must match Stock Quantity in base units"],
    ["Bulk Upload", "Adds new medicines; does not update existing medicines. Upload only the Medicines sheet."],
  ]), "Field Options");
  return workbook;
}