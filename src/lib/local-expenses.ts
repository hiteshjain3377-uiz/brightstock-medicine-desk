/**
 * Local-only expense ledger for the Local plan.
 *
 * Operational expenses, vendors and inventory (stock purchase) entries are
 * stored in the store's IndexedDB on this device. Nothing here calls Lovable Cloud.
 *
 * Rows are schemaless in IndexedDB, so newer optional fields are simply absent
 * on rows saved by earlier versions. Those rows keep working.
 */
import { ensureLocalStore, uuid } from "@/data/indexeddb/db";
import { PAYMENT_MODES as MEDICINE_PAYMENT_MODES } from "@/lib/medicine-inventory";

export const EXPENSE_STORES = ["operational_expenses", "expense_vendors", "inventory_purchases", "stock_items"] as const;
export type ExpenseStore = (typeof EXPENSE_STORES)[number];

export const OPERATIONAL_CATEGORY_GROUPS: { label: string; items: string[] }[] = [
  {
    label: "Occupancy & Utilities",
    items: [
      "Rent / Lease",
      "Electricity",
      "Water",
      "Gas / LPG / PNG",
      "Internet & Wi-Fi",
      "Phone / Mobile Bills",
      "Property Tax",
      "Society / Maintenance Charges",
    ],
  },
  {
    label: "Raw Material & Kitchen",
    items: [
      "Raw Materials / Groceries",
      "Vegetables & Fruits",
      "Dairy & Bakery",
      "Meat / Poultry / Seafood",
      "Beverages (Tea, Coffee, Juices)",
      "Packaging Materials",
      "Disposables & Tissues",
      "Kitchen Consumables",
    ],
  },
  {
    label: "Staff & Payroll",
    items: [
      "Salaries & Wages",
      "Staff Incentives / Bonus",
      "Staff Food & Meals",
      "Staff Uniform",
      "Staff Accommodation",
      "PF / ESI / Statutory Dues",
      "Training & Recruitment",
    ],
  },
  {
    label: "Cleaning & Maintenance",
    items: [
      "Housekeeping Supplies",
      "Pest Control",
      "Equipment Repair & Maintenance",
      "AC / Refrigeration Service",
      "Plumbing & Electrical Repairs",
      "Furniture Repair",
    ],
  },
  {
    label: "Marketing & Sales",
    items: [
      "Social Media Ads (Meta / Google)",
      "Influencer / Promotions",
      "Printing (flyers, menus, standees)",
      "Photography / Videography",
      "Loyalty & Discount Costs",
      "Aggregator Commissions (Zomato / Swiggy)",
    ],
  },
  {
    label: "Fees, Licenses & Compliance",
    items: [
      "FSSAI License",
      "Trade License / Shop Act",
      "GST & Tax Filing Fees",
      "CA / Accounting Fees",
      "Legal / Consultancy Fees",
      "Insurance (fire, liability, staff)",
    ],
  },
  {
    label: "Software & Subscriptions",
    items: ["POS / Billing Software", "Add-on Subscriptions", "Music Licensing", "CCTV / Security Subscription", "Payment Gateway Charges"],
  },
  {
    label: "Logistics & Delivery",
    items: ["Fuel / Vehicle Expenses", "Delivery Rider Payouts", "Courier / Shipping", "Vehicle Maintenance"],
  },
  {
    label: "Financial",
    items: ["Bank Charges", "Loan EMI / Interest", "Payment Processing Fees", "Cash Handling / Deposit Fees"],
  },
  {
    label: "Miscellaneous",
    items: [
      "Guest Complimentary / Wastage",
      "Decor & Ambience",
      "Festival / Event Expenses",
      "Office Stationery",
      "Travel & Conveyance",
      "Donations / CSR",
      "Other / Uncategorized",
    ],
  },
];

export const OPERATIONAL_CATEGORIES: string[] = OPERATIONAL_CATEGORY_GROUPS.flatMap((g) => g.items);

export const PAYMENT_MODES = ["Cash", "UPI", "Card", "Bank Transfer", "Cheque"] as const;

export const RECURRENCE_OPTIONS = ["monthly", "quarterly", "yearly"] as const;

export const VENDOR_TYPES = [
  { value: "inventory", label: "Inventory / Raw Materials" },
  { value: "operational", label: "Operational / Services" },
  { value: "utility", label: "Utility (Electricity/Water)" },
  { value: "other", label: "Other" },
] as const;

export const VENDOR_STATUSES = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "blocked", label: "Blocked" },
] as const;
export type VendorStatus = (typeof VENDOR_STATUSES)[number]["value"];

/** Same GSTIN format check the rest of the app uses. */
export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[0-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const EXPENSE_PERIODS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "month", label: "This month" },
  { value: "30d", label: "Last 30 days" },
  { value: "custom", label: "Custom range" },
] as const;
export type ExpensePeriod = (typeof EXPENSE_PERIODS)[number]["value"];

export interface OperationalExpense {
  id: string;
  store_id: string;
  expense_date: string; // YYYY-MM-DD
  category: string;
  amount: number;
  payee: string;
  payment_mode: string;
  note: string; // description
  created_at: string;
  updated_at: string;
  // Optional: added after the first release, absent on older rows.
  notes?: string;
  invoice_number?: string;
  invoice_date?: string;
  gstin?: string;
  has_gst_bill?: boolean;
  gst_rate?: number;
  tax_amount?: number;
  is_recurring?: boolean;
  recurrence?: string;
  is_reimbursable?: boolean;
  receipt_url?: string;
}

export type OperationalExpenseInput = Omit<OperationalExpense, "id" | "store_id" | "created_at" | "updated_at">;

export interface ExpenseVendor {
  id: string;
  store_id: string;
  name: string;
  phone: string;
  gstin: string;
  address: string;
  created_at: string;
  updated_at: string;
  // Optional: added after the first release, absent on older rows.
  vendor_code?: string;
  email?: string;
  vendor_type?: string;
  status?: VendorStatus;
}

export type ExpenseVendorInput = Omit<ExpenseVendor, "id" | "store_id" | "created_at" | "updated_at">;

export interface InventoryPurchase {
  id: string;
  store_id: string;
  purchase_date: string; // YYYY-MM-DD
  item_name: string;
  quantity: number;
  unit_cost: number;
  vendor_id: string | null;
  vendor_name: string;
  invoice_number: string;
  created_at: string;
  updated_at: string;
  // Optional: added with payments and stock tracking. Absent on older rows.
  amount_paid?: number; // what was paid so far; absent = fully paid
  in_packs?: boolean; // quantity counted in packs (units_per_pack base units each)
  stock_item_id?: string | null; // stock item this purchase added stock to
  stock_added?: number; // base units added to that stock item
}

export type InventoryPurchaseInput = Omit<
  InventoryPurchase,
  "id" | "store_id" | "created_at" | "updated_at" | "stock_item_id" | "stock_added"
>;

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatINR(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  return `₹${round2(safe).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function todayISO(): string {
  const d = new Date();
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Start and end (YYYY-MM-DD) for a period preset. Empty strings mean open-ended. */
export function periodRange(period: ExpensePeriod, customFrom: string, customTo: string): [string, string] {
  const today = todayISO();
  if (period === "today") return [today, today];
  if (period === "month") return [`${today.slice(0, 7)}-01`, today];
  if (period === "30d") {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    const pad = (v: number) => String(v).padStart(2, "0");
    return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, today];
  }
  if (period === "custom") return [customFrom, customTo];
  return ["", ""];
}

/** Empty `from` / `to` means open-ended. Dates are YYYY-MM-DD strings, so string compare works. */
export function inDateRange(date: string, from: string, to: string): boolean {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

export function purchaseTotal(p: Pick<InventoryPurchase, "quantity" | "unit_cost">): number {
  return round2(p.quantity * p.unit_cost);
}

/** Amount still owed to the vendor on one purchase. Rows without amount_paid count as fully paid. */
export function purchaseDues(p: Pick<InventoryPurchase, "quantity" | "unit_cost" | "amount_paid">): number {
  const paid = p.amount_paid ?? purchaseTotal(p);
  return round2(Math.max(0, purchaseTotal(p) - paid));
}

export interface VendorSpend {
  purchases: number;
  payments: number;
  total: number;
  dues: number;
}

/**
 * A line belongs to a vendor by vendor id when it is linked to one, otherwise by name.
 * Add Medicine rows store only the vendor name, so they match by name.
 */
export function rowBelongsToVendor(
  row: Pick<InventoryExpenseRow, "vendor_id" | "vendor_name">,
  vendor: Pick<ExpenseVendor, "id" | "name">,
): boolean {
  if (row.vendor_id) return row.vendor_id === vendor.id;
  const name = (row.vendor_name || "").trim().toLowerCase();
  return name !== "" && name === vendor.name.trim().toLowerCase();
}

/**
 * Total spent per vendor = inventory lines (manual purchases and Add Medicine rows)
 * that belong to the vendor + operational expenses whose payee matches the vendor name.
 */
export function vendorSpend(
  vendors: ExpenseVendor[],
  operational: OperationalExpense[],
  inventoryRows: InventoryExpenseRow[],
): Record<string, VendorSpend> {
  const out: Record<string, VendorSpend> = {};
  for (const v of vendors) {
    const key = v.name.trim().toLowerCase();
    const mine = inventoryRows.filter((r) => rowBelongsToVendor(r, v));
    const purchased = mine.reduce((sum, r) => sum + r.total, 0);
    const paid = operational
      .filter((e) => (e.payee || "").trim().toLowerCase() === key)
      .reduce((sum, e) => sum + e.amount, 0);
    const dues = mine.reduce((sum, r) => sum + r.due, 0);
    out[v.id] = {
      purchases: round2(purchased),
      payments: round2(paid),
      total: round2(purchased + paid),
      dues: round2(dues),
    };
  }
  return out;
}

async function openExpenseDb(storeId: string) {
  return ensureLocalStore(storeId, EXPENSE_STORES[0], [...EXPENSE_STORES]);
}

interface Timestamped {
  id: string;
  store_id: string;
  created_at: string;
  updated_at: string;
}

async function listRows<T>(storeId: string, store: ExpenseStore): Promise<T[]> {
  const db = await openExpenseDb(storeId);
  return (await db.getAll(store)) as T[];
}

async function saveRow<T extends Timestamped>(
  storeId: string,
  store: ExpenseStore,
  input: object,
  id?: string,
): Promise<T> {
  const db = await openExpenseDb(storeId);
  const existing = id ? ((await db.get(store, id)) as T | undefined) : undefined;
  const now = new Date().toISOString();
  const row = {
    ...input,
    id: id ?? uuid(),
    store_id: storeId,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  } as unknown as T;
  await db.put(store, row);
  return row;
}

async function removeRow(storeId: string, store: ExpenseStore, id: string): Promise<void> {
  const db = await openExpenseDb(storeId);
  await db.delete(store, id);
}

function sortNewestFirst<T extends { created_at: string }>(rows: T[], dateOf: (r: T) => string): T[] {
  return [...rows].sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || b.created_at.localeCompare(a.created_at));
}

// Operational expenses

export async function listOperationalExpenses(storeId: string): Promise<OperationalExpense[]> {
  const rows = await listRows<OperationalExpense>(storeId, "operational_expenses");
  return sortNewestFirst(rows, (r) => r.expense_date);
}

export function saveOperationalExpense(storeId: string, input: OperationalExpenseInput, id?: string) {
  return saveRow<OperationalExpense>(storeId, "operational_expenses", input, id);
}

export function deleteOperationalExpense(storeId: string, id: string) {
  return removeRow(storeId, "operational_expenses", id);
}

// Vendors

export async function listVendors(storeId: string): Promise<ExpenseVendor[]> {
  const rows = await listRows<ExpenseVendor>(storeId, "expense_vendors");
  return [...rows].sort((a, b) => a.name.localeCompare(b.name));
}

/** Fired after a vendor is added, edited or deleted, so every open vendor picker refreshes without a reload. */
export const VENDORS_CHANGED_EVENT = "medico:vendors-changed";

function notifyVendorsChanged(storeId: string): void {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(VENDORS_CHANGED_EVENT, { detail: storeId }));
}

export async function saveVendor(storeId: string, input: ExpenseVendorInput, id?: string): Promise<ExpenseVendor> {
  const row = await saveRow<ExpenseVendor>(storeId, "expense_vendors", input, id);
  notifyVendorsChanged(storeId);
  return row;
}

export async function deleteVendor(storeId: string, id: string): Promise<void> {
  await removeRow(storeId, "expense_vendors", id);
  notifyVendorsChanged(storeId);
}

// Inventory purchases

export async function listInventoryPurchases(storeId: string): Promise<InventoryPurchase[]> {
  const rows = await listRows<InventoryPurchase>(storeId, "inventory_purchases");
  return sortNewestFirst(rows, (r) => r.purchase_date);
}

/** One line on the Inventory Expenses table: a manual purchase, or a medicine saved with Add Medicine. */
export interface InventoryExpenseRow {
  key: string;
  source: "purchase" | "medicine";
  id: string;
  date: string; // YYYY-MM-DD
  item: string;
  vendor_name: string;
  vendor_id: string | null; // null for Add Medicine rows (matched by name)
  due: number; // still owed to the vendor on this line
  reference: string; // invoice or receipt number
  method: string;
  gst_rate: number | null;
  quantity: number | null;
  unit_cost: number | null;
  base: number;
  gst: number;
  total: number;
  created_at: string;
}

/** Purchase fields Add Medicine saves on each medicine row. Older rows may not have them. */
export interface MedicinePurchaseSource {
  id: string;
  store_id: string;
  name: string;
  base_unit?: string | null;
  cost_price?: number | string | null;
  gst_rate?: number | string | null;
  tax_mode?: string | null;
  purchase_total?: number | string | null;
  amount_paid?: number | string | null;
  payment_mode?: string | null;
  vendor_name?: string | null;
  receipt_number?: string | null;
  receipt_date?: string | null;
  created_at?: string;
}

const MEDICINE_PAYMENT_LABELS = new Map<string, string>(
  MEDICINE_PAYMENT_MODES.map((m): [string, string] => [m.value, m.label]),
);

function localDayOf(iso: string | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function numOrNull(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function purchaseExpenseRow(p: InventoryPurchase): InventoryExpenseRow {
  const total = purchaseTotal(p);
  return {
    key: `purchase:${p.id}`,
    source: "purchase",
    id: p.id,
    date: p.purchase_date,
    item: p.item_name,
    vendor_name: p.vendor_name || "",
    vendor_id: p.vendor_id ?? null,
    due: purchaseDues(p),
    reference: p.invoice_number || "",
    method: "-",
    gst_rate: null,
    quantity: p.quantity,
    unit_cost: p.unit_cost,
    base: total,
    gst: 0,
    total,
    created_at: p.created_at,
  };
}

/**
 * One expense row per medicine saved with Add Medicine that has a purchase cost.
 * Base and GST are backed out of the saved total (the form stores only the total),
 * so each purchase is counted once and nothing is stored twice.
 */
export function medicinePurchaseRows(storeId: string, items: MedicinePurchaseSource[]): InventoryExpenseRow[] {
  const out: InventoryExpenseRow[] = [];
  for (const it of items) {
    if (it.store_id !== storeId) continue;
    const cost = numOrNull(it.cost_price) ?? 0;
    const total = round2(numOrNull(it.purchase_total) ?? 0);
    if (cost <= 0 && total <= 0) continue;
    const gstRate = numOrNull(it.gst_rate);
    const rate = gstRate && gstRate > 0 ? gstRate : 0;
    const base = round2(total / (1 + rate / 100));
    const gst = round2(total - base);
    // Exclusive: the line amount is the base. Inclusive: the line amount is the total.
    const lineAmount = it.tax_mode === "inclusive" ? total : base;
    const qty = cost > 0 ? round2(lineAmount / cost) : 0;
    const mode = it.payment_mode ?? "";
    const created = it.created_at ?? "";
    out.push({
      key: `medicine:${it.id}`,
      source: "medicine",
      id: it.id,
      date: it.receipt_date || localDayOf(created) || todayISO(),
      item: it.name,
      quantity: qty > 0 ? qty : null,
      unit_cost: cost > 0 ? cost : null,
      vendor_name: it.vendor_name || "",
      vendor_id: null,
      due: round2(Math.max(0, total - (numOrNull(it.amount_paid) ?? total))),
      reference: it.receipt_number || "",
      method: MEDICINE_PAYMENT_LABELS.get(mode) ?? (mode || "-"),
      gst_rate: gstRate,
      base,
      gst,
      total,
      created_at: created,
    });
  }
  return out;
}

/** Manual purchases and Add Medicine purchases together, newest first. */
export async function listInventoryExpenseRows(storeId: string): Promise<InventoryExpenseRow[]> {
  const [purchases, db] = await Promise.all([
    listInventoryPurchases(storeId),
    ensureLocalStore(storeId, "catalog_items"),
  ]);
  const items = (await db.getAll("catalog_items")) as MedicinePurchaseSource[];
  const rows = [...purchases.map(purchaseExpenseRow), ...medicinePurchaseRows(storeId, items)];
  return rows.sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
}

/** Adds (or takes away, when negative) base units on a stock item. A missing item is skipped. */
async function adjustStockItem(storeId: string, itemId: string, delta: number): Promise<void> {
  if (!itemId || !delta) return;
  const db = await openExpenseDb(storeId);
  const item = (await db.get("stock_items", itemId)) as StockItem | undefined;
  if (!item) return;
  await db.put("stock_items", { ...item, stock: round2(item.stock + delta), updated_at: new Date().toISOString() });
}

/**
 * Saves a stock purchase and keeps stock in sync: the stock item with the same
 * name (case-insensitive) gets the purchased base units added. Editing first
 * takes back what the old entry added, so stock is never counted twice.
 */
export async function saveInventoryPurchase(storeId: string, input: InventoryPurchaseInput, id?: string) {
  const db = await openExpenseDb(storeId);
  const prev = id ? ((await db.get("inventory_purchases", id)) as InventoryPurchase | undefined) : undefined;
  if (prev?.stock_item_id && prev.stock_added) {
    await adjustStockItem(storeId, prev.stock_item_id, -prev.stock_added);
  }
  const key = input.item_name.trim().toLowerCase();
  const match = (await listStockItems(storeId)).find((it) => it.name.trim().toLowerCase() === key);
  const stockAdded = match ? round2(input.quantity * (input.in_packs ? match.units_per_pack || 1 : 1)) : 0;
  if (match && stockAdded) await adjustStockItem(storeId, match.id, stockAdded);
  return saveRow<InventoryPurchase>(
    storeId,
    "inventory_purchases",
    { ...input, stock_item_id: match ? match.id : null, stock_added: stockAdded },
    id,
  );
}

export async function deleteInventoryPurchase(storeId: string, id: string): Promise<void> {
  const db = await openExpenseDb(storeId);
  const prev = (await db.get("inventory_purchases", id)) as InventoryPurchase | undefined;
  if (prev?.stock_item_id && prev.stock_added) {
    await adjustStockItem(storeId, prev.stock_item_id, -prev.stock_added);
  }
  await removeRow(storeId, "inventory_purchases", id);
}

/**
 * Records a payment made to a vendor and applies it to that vendor's open
 * purchases, oldest first. Only `amount_paid` changes; stock is not touched.
 * Returns the amount actually applied.
 */
export async function recordVendorPayment(storeId: string, vendorId: string, amount: number): Promise<number> {
  const db = await openExpenseDb(storeId);
  const all = (await db.getAll("inventory_purchases")) as InventoryPurchase[];
  const open = all
    .filter((p) => p.vendor_id === vendorId && purchaseDues(p) > 0)
    .sort((a, b) => a.purchase_date.localeCompare(b.purchase_date) || a.created_at.localeCompare(b.created_at));
  const now = new Date().toISOString();
  let left = round2(amount);
  let applied = 0;
  for (const p of open) {
    if (left <= 0) break;
    const pay = Math.min(purchaseDues(p), left);
    const paid = round2((p.amount_paid ?? purchaseTotal(p)) + pay);
    await db.put("inventory_purchases", { ...p, amount_paid: paid, updated_at: now });
    left = round2(left - pay);
    applied = round2(applied + pay);
  }
  return applied;
}

// Stock items (Inventory > Stock Items). Stock is always counted in base units
// (tablets, ml...). A pack holds `units_per_pack` base units.

export const STOCK_CATEGORIES: string[] = [
  "Tablet",
  "Capsule",
  "Syrup",
  "Injection",
  "Ointment & Cream",
  "Drops",
  "Powder",
  "Inhaler",
  "Surgical & Consumables",
  "Other",
];
export const BASE_UNIT_OPTIONS: string[] = ["Smallest unit", "Piece", "Tablet", "Capsule", "ml", "g", "Unit"];
export const PACK_UNIT_OPTIONS: string[] = ["Pack", "Strip", "Box", "Bottle", "Carton", "Vial", "Tube", "Sachet"];
export const PURCHASE_UNIT_OPTIONS: string[] = ["Unit", ...PACK_UNIT_OPTIONS];
export const CONTENT_UNIT_OPTIONS: string[] = ["ml", "L", "mg", "g", "kg", "mcg", "IU"];
export const GST_RATE_OPTIONS: number[] = [0, 5, 12, 18, 28];
export const TAX_MODE_OPTIONS = [
  { value: "exclusive", label: "Exclusive" },
  { value: "inclusive", label: "Inclusive" },
] as const;
export type TaxMode = (typeof TAX_MODE_OPTIONS)[number]["value"];
export const DEFAULT_LOW_STOCK = 10;
export const STOCK_STATUS_OPTIONS = [
  { value: "all", label: "All stock" },
  { value: "in", label: "In stock" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
] as const;
export type StockStatus = "in" | "low" | "out";
export type StockFilter = (typeof STOCK_STATUS_OPTIONS)[number]["value"];

export interface StockItem {
  id: string;
  store_id: string;
  name: string;
  category: string;
  manufacturer: string;
  rack_location: string;
  base_unit: string;
  pack_unit: string;
  units_per_pack: number;
  content_size: number | null;
  content_size_unit: string;
  allow_loose_sale: boolean;
  mrp: number;
  cost_price: number;
  selling_price: number;
  gst_rate: number;
  tax_mode: TaxMode;
  hsn_code: string;
  purchase_unit: string;
  vendor_name: string;
  invoice_number: string;
  batch_number: string;
  manufacture_date: string;
  expiry_date: string;
  sku: string;
  barcode: string;
  stock: number; // base units on hand
  min_stock: number; // low-stock alert level, in base units
  is_available: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
}

export type StockItemInput = Omit<StockItem, "id" | "store_id" | "created_at" | "updated_at">;

export function stockStatus(item: Pick<StockItem, "stock" | "min_stock">): StockStatus {
  if (item.stock <= 0) return "out";
  if (item.stock <= item.min_stock) return "low";
  return "in";
}

/** "2 Strips + 5 tablets" style label. Falls back to plain base units when there is no pack size. */
export function formatStockLabel(
  item: Pick<StockItem, "stock" | "units_per_pack" | "pack_unit" | "base_unit">,
): string {
  const base = item.base_unit === "Smallest unit" ? "units" : item.base_unit.toLowerCase();
  const stock = round2(item.stock);
  const upp = Number.isInteger(item.units_per_pack) && item.units_per_pack > 1 ? item.units_per_pack : 0;
  if (!upp || !Number.isInteger(stock)) return `${stock} ${base}`;
  const packs = Math.floor(stock / upp);
  const loose = stock % upp;
  const pack = item.pack_unit.toLowerCase();
  const parts: string[] = [];
  if (packs > 0) parts.push(`${packs} ${packs === 1 ? pack : `${pack}s`}`);
  if (loose > 0 || packs === 0) parts.push(`${loose} ${base}`);
  return parts.join(" + ");
}

export function filterStockItems(
  items: StockItem[],
  f: { search: string; category: string; status: StockFilter },
): StockItem[] {
  const q = f.search.trim().toLowerCase();
  return items.filter((it) => {
    if (f.category !== "all" && it.category !== f.category) return false;
    if (f.status !== "all" && stockStatus(it) !== f.status) return false;
    if (!q) return true;
    return [it.name, it.manufacturer, it.sku, it.barcode, it.batch_number, it.hsn_code].some((v) =>
      (v || "").toLowerCase().includes(q),
    );
  });
}

export function stockTotals(items: StockItem[]) {
  let inStock = 0;
  let low = 0;
  let out = 0;
  let costValue = 0;
  let sellingValue = 0;
  for (const it of items) {
    const status = stockStatus(it);
    if (status === "out") out += 1;
    else if (status === "low") low += 1;
    else inStock += 1;
    costValue += it.cost_price * it.stock;
    sellingValue += it.selling_price * it.stock;
  }
  return {
    count: items.length,
    inStock,
    low,
    out,
    costValue: round2(costValue),
    sellingValue: round2(sellingValue),
  };
}

export async function listStockItems(storeId: string): Promise<StockItem[]> {
  const rows = await listRows<StockItem>(storeId, "stock_items");
  return [...rows].sort((a, b) => a.name.localeCompare(b.name));
}

export function saveStockItem(storeId: string, input: StockItemInput, id?: string) {
  return saveRow<StockItem>(storeId, "stock_items", input, id);
}

export function deleteStockItem(storeId: string, id: string) {
  return removeRow(storeId, "stock_items", id);
}
