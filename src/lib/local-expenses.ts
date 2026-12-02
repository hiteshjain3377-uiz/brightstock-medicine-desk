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

export const EXPENSE_STORES = ["operational_expenses", "expense_vendors", "inventory_purchases"] as const;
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
}

export type InventoryPurchaseInput = Omit<InventoryPurchase, "id" | "store_id" | "created_at" | "updated_at">;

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

export interface VendorSpend {
  purchases: number;
  payments: number;
  total: number;
}

/**
 * Total spent per vendor = inventory purchases linked to the vendor
 * + operational expenses whose payee matches the vendor name.
 */
export function vendorSpend(
  vendors: ExpenseVendor[],
  operational: OperationalExpense[],
  purchases: InventoryPurchase[],
): Record<string, VendorSpend> {
  const out: Record<string, VendorSpend> = {};
  for (const v of vendors) {
    const key = v.name.trim().toLowerCase();
    const purchased = purchases
      .filter((p) => p.vendor_id === v.id)
      .reduce((sum, p) => sum + purchaseTotal(p), 0);
    const paid = operational
      .filter((e) => (e.payee || "").trim().toLowerCase() === key)
      .reduce((sum, e) => sum + e.amount, 0);
    out[v.id] = {
      purchases: round2(purchased),
      payments: round2(paid),
      total: round2(purchased + paid),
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

export function saveVendor(storeId: string, input: ExpenseVendorInput, id?: string) {
  return saveRow<ExpenseVendor>(storeId, "expense_vendors", input, id);
}

export function deleteVendor(storeId: string, id: string) {
  return removeRow(storeId, "expense_vendors", id);
}

// Inventory purchases

export async function listInventoryPurchases(storeId: string): Promise<InventoryPurchase[]> {
  const rows = await listRows<InventoryPurchase>(storeId, "inventory_purchases");
  return sortNewestFirst(rows, (r) => r.purchase_date);
}

export function saveInventoryPurchase(storeId: string, input: InventoryPurchaseInput, id?: string) {
  return saveRow<InventoryPurchase>(storeId, "inventory_purchases", input, id);
}

export function deleteInventoryPurchase(storeId: string, id: string) {
  return removeRow(storeId, "inventory_purchases", id);
}
