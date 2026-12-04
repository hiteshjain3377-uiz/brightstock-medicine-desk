/**
 * Local accounting for the Local plan: P&L Statement, Balance Sheet and GST Reports.
 *
 * Everything is read from this store's IndexedDB on this device (bills, returns,
 * customer dues, expenses, purchases, stock), so the tabs work offline in the
 * installed desktop app. Nothing here calls Lovable Cloud.
 *
 * How the three reports stay tied together:
 * - A bill's revenue is its total less its GST. A customer return reverses revenue, GST and
 *   the money it refunded in the same way.
 * - Cost of goods sold = units sold x the medicine's purchase cost. Returned units that go
 *   back to stock are added back.
 * - Operational expenses are expensed ex-GST. GST on purchases and expenses with a GST bill
 *   is input credit.
 * - Balance sheet cash, dues, payables and GST follow the same flows as the P&L. The stock on
 *   hand is counted at its current value; the difference to purchases less cost of sales is
 *   shown as "Opening stock & stock adjustments" so the sheet always balances.
 */
import { ensureLocalStore } from "@/data/indexeddb/db";
import { round2 } from "@/lib/money";
import {
  formatINR, listInventoryExpenseRows, listOperationalExpenses, listStockItems, listVendors, todayISO, vendorSpend,
  type ExpenseVendor, type InventoryExpenseRow, type OperationalExpense, type VendorSpend,
} from "@/lib/local-expenses";
import { batchesFromRow } from "@/lib/medicine-batches";

/** IndexedDB stores this module reads. Missing ones are created on first use. */
export const ACCOUNTING_STORES = [
  "orders", "order_items", "catalog_items", "customer_returns", "customer_due_ledger",
] as const;

/** Bill statuses that never count as sales. */
const CLOSED_STATUSES = ["deleted", "rejected", "cancelled", "canceled", "void"];
/** Refund modes that leave the till or the bank. */
const CASH_REFUND_MODES = ["Cash", "UPI", "Card"];
const ADJUST_MODE = "Adjust against dues";
/** Standard GST slabs; rates found on a line are snapped to these. */
const STANDARD_RATES = [0, 0.1, 0.25, 1, 1.5, 3, 5, 6, 7.5, 12, 18, 28];

// ---------------------------------------------------------------------------
// Row shapes as saved by the POS, returns and dues code
// ---------------------------------------------------------------------------

export interface SaleOrder {
  id: string;
  order_number?: string | null;
  created_at: string;
  status?: string | null;
  customer_name?: string | null;
  total_amount?: number | null;
  tax_amount?: number | null;
  payment_status?: string | null;
  payment_method?: string | null;
  amount_paid?: number | null;
  due_amount?: number | null;
  customer_gst_number?: string | null;
}

export interface SaleItem {
  id: string;
  order_id: string;
  hsn_code?: string | null;
  catalog_item_id?: string | null;
  item_name?: string | null;
  quantity?: number | null;
  total_price?: number | null;
  tax_amount?: number | null;
  gst_rate?: number | null;
}

export interface ReturnRow {
  id: string;
  created_at: string;
  credit_note_number?: string | null;
  order_number?: string | null;
  catalog_item_id?: string | null;
  item_name?: string | null;
  quantity?: number | null;
  unit_price?: number | null;
  tax_amount?: number | null;
  taxable_amount?: number | null;
  line_tax_amount?: number | null;
  gst_rate?: number | null;
  restocked?: boolean | null;
  refund_amount?: number | null;
  refund_mode?: string | null;
  customer_name?: string | null;
}

interface DueLedgerRow {
  created_at: string;
  event_type?: string | null;
  amount?: number | null;
  order_number?: string | null;
}

interface CatalogRow {
  id: string;
  stock?: number | null;
  cost_price?: number | null;
  [key: string]: unknown;
}

export interface LedgerData {
  orders: SaleOrder[];
  itemsByOrder: Map<string, SaleItem[]>;
  returns: ReturnRow[];
  /** Cash received against customer dues (excludes dues cleared by a return adjustment). */
  dueClears: { created_at: string; amount: number }[];
  costByItem: Map<string, number>;
  /** HSN and unit per catalog item, used when a bill line has no HSN of its own. */
  hsnByItem: Map<string, { hsn: string; unit: string }>;
  /** Current value of medicine stock at purchase cost (active batches, or stock x cost). */
  medicineStockValue: number;
  /** Current value of stock items at cost. */
  stockItemValue: number;
  purchases: InventoryExpenseRow[];
  opex: OperationalExpense[];
  vendors: ExpenseVendor[];
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Local calendar date (YYYY-MM-DD) of a stored timestamp. */
export function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dayOf(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : ymd(d);
}

export function parseDay(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(iso: string, days: number): string {
  const d = parseDay(iso);
  return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

/** Empty strings never match, so a missing date is never counted. */
export function inPeriod(date: string, from: string, to: string): boolean {
  return !!date && date >= from && date <= to;
}

export const dmy = (iso: string) => {
  const p = iso.slice(0, 10).split("-");
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : iso;
};

/** Indian grouping, 2 decimals, minus sign in front of the rupee symbol. */
export const inr = (n: number) => {
  const v = round2(Number.isFinite(n) ? n : 0);
  return v < 0 ? `-${formatINR(-v)}` : formatINR(v);
};

export const pct = (n: number | null) => (n == null || !Number.isFinite(n) ? "-" : `${n.toFixed(1)}%`);

export const snapRate = (stored: number | null | undefined, tax: number, taxable: number): number => {
  let r: number | null = stored == null || !Number.isFinite(Number(stored)) ? null : Number(stored);
  if ((r == null || r === 0) && tax > 0.005 && taxable > 0) r = (tax / taxable) * 100;
  if (r == null) return 0;
  let best = r;
  let bestDiff = Infinity;
  for (const s of STANDARD_RATES) {
    const diff = Math.abs(s - r);
    if (diff < bestDiff) { bestDiff = diff; best = s; }
  }
  return bestDiff <= 0.6 ? best : round2(r);
};

export type PresetKey = "today" | "yesterday" | "7days" | "month" | "year" | "custom";

export const PRESET_LABELS: Record<PresetKey, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "7days": "Last 7 days",
  month: "This month",
  year: "This year",
  custom: "Custom range",
};

/** Start and end (YYYY-MM-DD, inclusive) of a date-range preset, on this device's calendar. */
export function presetRange(key: Exclude<PresetKey, "custom">, today: string = todayISO()): { from: string; to: string } {
  if (key === "today") return { from: today, to: today };
  if (key === "yesterday") {
    const y = addDaysISO(today, -1);
    return { from: y, to: y };
  }
  if (key === "7days") return { from: addDaysISO(today, -6), to: today };
  if (key === "year") return { from: `${today.slice(0, 4)}-01-01`, to: today };
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

const gstOfExpense = (e: OperationalExpense) => (e.has_gst_bill ? round2(num(e.tax_amount)) : 0);
const exGstOfExpense = (e: OperationalExpense) => round2(num(e.amount) - gstOfExpense(e));
const dateOfExpense = (e: OperationalExpense) => String(e.expense_date || "").slice(0, 10);

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

function medicineValue(row: CatalogRow, cost: number): number {
  const live = batchesFromRow(row).filter(
    (b) => b.status !== "written-off" && b.status !== "quarantined" && !b.quarantined && !b.is_quarantined,
  );
  if (live.length > 0) {
    return live.reduce((s, b) => s + Math.max(0, Math.floor(num(b.qty))) * (num(b.purchase_rate) || cost), 0);
  }
  return Math.max(0, num(row.stock)) * cost;
}

/** Reads everything the three reports need from this store's IndexedDB on this device. */
export async function loadLedgerData(storeId: string): Promise<LedgerData> {
  const db = await ensureLocalStore(storeId, "orders", [...ACCOUNTING_STORES]);
  const orders = (await db.getAll("orders")) as SaleOrder[];
  const items = (await db.getAll("order_items")) as SaleItem[];
  const catalog = (await db.getAll("catalog_items")) as CatalogRow[];
  const returns = (await db.getAll("customer_returns")) as ReturnRow[];
  const ledger = (await db.getAll("customer_due_ledger")) as DueLedgerRow[];
  const [stockItems, purchases, opex, vendors] = await Promise.all([
    listStockItems(storeId),
    listInventoryExpenseRows(storeId),
    listOperationalExpenses(storeId),
    listVendors(storeId),
  ]);

  const itemsByOrder = new Map<string, SaleItem[]>();
  for (const it of items) {
    const list = itemsByOrder.get(it.order_id) ?? [];
    list.push(it);
    itemsByOrder.set(it.order_id, list);
  }

  const costByItem = new Map<string, number>();
  const hsnByItem = new Map<string, { hsn: string; unit: string }>();
  let medicineStockValue = 0;
  for (const c of catalog) {
    const cost = Math.max(0, num(c.cost_price));
    costByItem.set(c.id, cost);
    hsnByItem.set(c.id, {
      hsn: String(c.hsn_code ?? "").trim(),
      unit: String(c.unit ?? c.base_unit ?? "").trim(),
    });
    medicineStockValue += medicineValue(c, cost);
  }

  const stockItemValue = stockItems.reduce(
    (s, it) => s + Math.max(0, num(it.stock)) * Math.max(0, num(it.cost_price)),
    0,
  );

  // A return that clears dues against the refund is booked in the Balance Sheet as a credit
  // adjustment, not as cash, so it is left out of the cash receipts here.
  const dueClears = ledger
    .filter((r) => String(r.event_type || "").startsWith("clear") && !String(r.order_number || "").startsWith("RETURN-") && num(r.amount) > 0)
    .map((r) => ({ created_at: r.created_at, amount: num(r.amount) }));

  return {
    orders, itemsByOrder, returns, dueClears, costByItem, hsnByItem,
    medicineStockValue: round2(medicineStockValue),
    stockItemValue: round2(stockItemValue),
    purchases, opex, vendors,
  };
}

// ---------------------------------------------------------------------------
// Per-row facts
// ---------------------------------------------------------------------------

/** A bill counts as a sale unless it was deleted, rejected or cancelled. */
export function isCountedSale(o: SaleOrder): boolean {
  return !CLOSED_STATUSES.includes(String(o.status || "").toLowerCase());
}

export interface SaleFacts { total: number; tax: number; taxable: number; paid: number; due: number }

export function saleFacts(o: SaleOrder): SaleFacts {
  const total = round2(num(o.total_amount));
  const tax = round2(num(o.tax_amount));
  const taxable = round2(total - tax);
  const status = String(o.payment_status || "").toLowerCase();
  const rawPaid = status === "paid" ? total : o.amount_paid != null ? num(o.amount_paid) : total - num(o.due_amount);
  const paid = round2(Math.min(total, Math.max(0, rawPaid)));
  return { total, tax, taxable, paid, due: round2(total - paid) };
}

export interface ReturnFacts {
  taxable: number;
  tax: number;
  total: number;
  cashOut: number;
  adjust: number;
  /** Value reversed that was not paid back in cash or against dues: wallet credit or exchange. */
  credit: number;
}

export function returnFacts(r: ReturnRow): ReturnFacts {
  const qty = num(r.quantity);
  const taxable = round2(r.taxable_amount != null ? num(r.taxable_amount) : num(r.unit_price) * qty);
  const tax = round2(r.line_tax_amount != null ? num(r.line_tax_amount) : num(r.tax_amount) * qty);
  const total = round2(taxable + tax);
  const refund = round2(Math.max(0, num(r.refund_amount)));
  const mode = String(r.refund_mode || "");
  const cashOut = CASH_REFUND_MODES.includes(mode) ? refund : 0;
  const adjust = mode === ADJUST_MODE ? refund : 0;
  return { taxable, tax, total, cashOut, adjust, credit: round2(total - cashOut - adjust) };
}

/** Cost of the units sold on these bills, less the cost of returned units that went back to stock. */
function costOfSoldUnits(d: LedgerData, orderIds: Set<string>, rets: ReturnRow[]): number {
  let cost = 0;
  for (const id of orderIds) {
    for (const it of d.itemsByOrder.get(id) ?? []) {
      cost += num(it.quantity) * (d.costByItem.get(it.catalog_item_id ?? "") ?? 0);
    }
  }
  for (const r of rets) {
    if (r.restocked && r.catalog_item_id) cost -= num(r.quantity) * (d.costByItem.get(r.catalog_item_id) ?? 0);
  }
  return round2(cost);
}

// ---------------------------------------------------------------------------
// P&L Statement
// ---------------------------------------------------------------------------

export interface PnlReport {
  bills: number;
  grossSales: number;
  returns: number;
  netRevenue: number;
  cogs: number;
  grossProfit: number;
  opexLines: { category: string; amount: number; count: number }[];
  opexTotal: number;
  netProfit: number;
  gstOutput: number;
  gstInput: number;
  vendors: { id: string; name: string; spend: VendorSpend }[];
}

export function buildPnl(d: LedgerData, from: string, to: string): PnlReport {
  const sales = d.orders.filter((o) => isCountedSale(o) && inPeriod(dayOf(o.created_at), from, to));
  let grossSales = 0;
  let gstOutput = 0;
  for (const o of sales) {
    const f = saleFacts(o);
    grossSales += f.taxable;
    gstOutput += f.tax;
  }
  const saleIds = new Set(sales.map((o) => o.id));

  const rets = d.returns.filter((r) => inPeriod(dayOf(r.created_at), from, to));
  let returns = 0;
  let returnTax = 0;
  for (const r of rets) {
    const f = returnFacts(r);
    returns += f.taxable;
    returnTax += f.tax;
  }

  const netRevenue = round2(grossSales - returns);
  const cogs = costOfSoldUnits(d, saleIds, rets);
  const grossProfit = round2(netRevenue - cogs);

  const opexRows = d.opex.filter((e) => inPeriod(dateOfExpense(e), from, to));
  const byCategory = new Map<string, { amount: number; count: number }>();
  let gstInput = 0;
  for (const e of opexRows) {
    const key = e.category || "Other / Uncategorized";
    const cur = byCategory.get(key) ?? { amount: 0, count: 0 };
    cur.amount = round2(cur.amount + exGstOfExpense(e));
    cur.count += 1;
    byCategory.set(key, cur);
    gstInput += gstOfExpense(e);
  }
  const opexLines = [...byCategory.entries()]
    .map(([category, v]) => ({ category, ...v }))
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category));
  const opexTotal = round2(opexLines.reduce((s, l) => s + l.amount, 0));

  const purchaseRows = d.purchases.filter((p) => inPeriod(p.date, from, to));
  for (const p of purchaseRows) gstInput += round2(p.gst);

  const spend = vendorSpend(d.vendors, opexRows, purchaseRows);
  const vendors = d.vendors
    .map((v) => ({ id: v.id, name: v.name, spend: spend[v.id] }))
    .filter((v) => v.spend && (v.spend.total > 0 || v.spend.dues > 0));

  return {
    bills: sales.length,
    grossSales: round2(grossSales),
    returns: round2(returns),
    netRevenue,
    cogs,
    grossProfit,
    opexLines,
    opexTotal,
    netProfit: round2(grossProfit - opexTotal),
    gstOutput: round2(gstOutput - returnTax),
    gstInput: round2(gstInput),
    vendors,
  };
}

// ---------------------------------------------------------------------------
// Balance Sheet (as of a date)
// ---------------------------------------------------------------------------

export interface BalanceSheetReport {
  cash: number;
  receivables: number;
  medicineStock: number;
  stockItems: number;
  gstInput: number;
  assets: number;
  payables: number;
  customerCredit: number;
  gstOutput: number;
  liabilities: number;
  capital: number;
  retained: number;
  stockAdjustment: number;
  equity: number;
  difference: number;
}

export function buildBalanceSheet(d: LedgerData, capital: number, asOf: string): BalanceSheetReport {
  const upTo = (date: string) => !!date && date <= asOf;
  const orderIds = new Set<string>();
  let salesPaid = 0;
  let salesDue = 0;
  let salesTax = 0;
  let salesTaxable = 0;
  for (const o of d.orders) {
    if (!isCountedSale(o) || !upTo(dayOf(o.created_at))) continue;
    const f = saleFacts(o);
    orderIds.add(o.id);
    salesPaid += f.paid;
    salesDue += f.due;
    salesTax += f.tax;
    salesTaxable += f.taxable;
  }

  const rets = d.returns.filter((r) => upTo(dayOf(r.created_at)));
  let retTaxable = 0;
  let retTax = 0;
  let retCashOut = 0;
  let retAdjust = 0;
  let retCredit = 0;
  for (const r of rets) {
    const f = returnFacts(r);
    retTaxable += f.taxable;
    retTax += f.tax;
    retCashOut += f.cashOut;
    retAdjust += f.adjust;
    retCredit += f.credit;
  }

  let clears = 0;
  for (const c of d.dueClears) if (upTo(dayOf(c.created_at))) clears += c.amount;

  let purchTotal = 0;
  let purchPaid = 0;
  let purchDue = 0;
  let purchGst = 0;
  let purchBase = 0;
  for (const p of d.purchases) {
    if (!upTo(p.date)) continue;
    purchTotal += p.total;
    purchPaid += p.total - p.due;
    purchDue += p.due;
    purchGst += p.gst;
    purchBase += p.base;
  }

  let opexPaid = 0;
  let opexGst = 0;
  let opexExGst = 0;
  for (const e of d.opex) {
    if (!upTo(dateOfExpense(e))) continue;
    opexPaid += num(e.amount);
    opexGst += gstOfExpense(e);
    opexExGst += exGstOfExpense(e);
  }

  const cogs = costOfSoldUnits(d, orderIds, rets);

  // Assets
  const cash = round2(capital + salesPaid + clears - purchPaid - opexPaid - retCashOut);
  const receivables = round2(salesDue - clears - retAdjust);
  const medicineStock = d.medicineStockValue;
  const stockItems = d.stockItemValue;
  const gstInput = round2(purchGst + opexGst);
  const assets = round2(cash + receivables + medicineStock + stockItems + gstInput);

  // Liabilities
  const payables = round2(purchDue);
  const customerCredit = round2(retCredit);
  const gstOutput = round2(salesTax - retTax);
  const liabilities = round2(payables + customerCredit + gstOutput);

  // Equity
  const capitalRow = round2(capital);
  const retained = round2(salesTaxable - retTaxable - cogs - opexExGst);
  const stockAdjustment = round2(medicineStock + stockItems - (purchBase - cogs));
  const equity = round2(capitalRow + retained + stockAdjustment);

  return {
    cash, receivables, medicineStock, stockItems, gstInput, assets,
    payables, customerCredit, gstOutput, liabilities,
    capital: capitalRow, retained, stockAdjustment, equity,
    difference: round2(assets - (liabilities + equity)),
  };
}

// ---------------------------------------------------------------------------
// GST reports
// ---------------------------------------------------------------------------

export interface GstLine {
  key: string;
  kind: "sale" | "return" | "purchase";
  date: string;
  doc: string;
  party: string;
  rate: number;
  taxable: number;
  tax: number;
  hsn?: string;
  unit?: string;
  qty?: number;
  name?: string;
  /** Customer GSTIN (sales and credit notes); empty for unregistered customers. */
  gstin?: string;
  /** Rate stored on the line is 0 but tax was charged. */
  nilWithTax?: boolean;
}

export interface GstBucket { rate: number; taxable: number; tax: number }

export interface GstIssue { title: string; detail: string }

export interface GstReport {
  salesLines: GstLine[];
  returnLines: GstLine[];
  purchaseLines: GstLine[];
  outBuckets: GstBucket[];
  inBuckets: GstBucket[];
  outTaxable: number;
  outTax: number;
  inTax: number;
  billTaxable: number;
  billOutputGst: number;
  cgstOut: number;
  sgstOut: number;
  cgstIn: number;
  sgstIn: number;
  netPayable: number;
  itcCarried: number;
  issues: GstIssue[];
  reconciled: boolean;
}

function bucketize(lines: GstLine[]): GstBucket[] {
  const m = new Map<number, GstBucket>();
  for (const l of lines) {
    const b = m.get(l.rate) ?? { rate: l.rate, taxable: 0, tax: 0 };
    b.taxable = round2(b.taxable + l.taxable);
    b.tax = round2(b.tax + l.tax);
    m.set(l.rate, b);
  }
  return [...m.values()].sort((a, b) => a.rate - b.rate);
}

export function buildGst(d: LedgerData, from: string, to: string): GstReport {
  const issues: GstIssue[] = [];
  const salesLines: GstLine[] = [];
  const mismatched: string[] = [];
  const gstinOf = (v: unknown) => String(v ?? "").trim().toUpperCase();
  const gstinByNumber = new Map<string, string>();
  for (const o of d.orders) if (o.order_number) gstinByNumber.set(o.order_number, gstinOf(o.customer_gst_number));
  let billTaxable = 0;
  let billOutputGst = 0;
  let missingNumber = 0;

  for (const o of d.orders) {
    if (!isCountedSale(o)) continue;
    const date = dayOf(o.created_at);
    if (!inPeriod(date, from, to)) continue;
    const f = saleFacts(o);
    billTaxable += f.taxable;
    billOutputGst += f.tax;
    const doc = o.order_number || o.id.slice(0, 8);
    if (!o.order_number) missingNumber += 1;
    const party = o.customer_name || "Walk-in customer";
    const items = d.itemsByOrder.get(o.id) ?? [];
    const itemTax = round2(items.reduce((s, i) => s + num(i.tax_amount), 0));

    const gstin = gstinOf(o.customer_gst_number);

    if (items.length > 0 && Math.abs(itemTax - f.tax) <= 0.05) {
      items.forEach((it, idx) => {
        const tax = round2(num(it.tax_amount));
        const gross = round2(num(it.total_price));
        // The rate saved on the bill line wins, so old bills keep the rate they were sold at.
        const rate = snapRate(it.gst_rate, tax, gross - tax);
        const taxable = rate > 0 ? round2((tax * 100) / rate) : round2(gross - tax);
        const meta = d.hsnByItem.get(it.catalog_item_id ?? "");
        salesLines.push({
          key: `${o.id}-${idx}`, kind: "sale", date, doc, party, rate, taxable, tax,
          hsn: String(it.hsn_code ?? "").trim() || meta?.hsn || "", unit: meta?.unit || "",
          qty: num(it.quantity), name: it.item_name || "", gstin,
          nilWithTax: it.gst_rate != null && Number(it.gst_rate) === 0 && tax > 0.005,
        });
      });
    } else {
      if (items.length > 0) mismatched.push(doc);
      const rate = snapRate(null, f.tax, f.taxable);
      salesLines.push({ key: o.id, kind: "sale", date, doc, party, rate, taxable: f.taxable, tax: f.tax, hsn: "", qty: 0, name: "Bill total", gstin });
    }
  }

  const returnLines: GstLine[] = [];
  let returnTaxable = 0;
  let returnTax = 0;
  let creditNoteNoRef = 0;
  for (const r of d.returns) {
    const date = dayOf(r.created_at);
    if (!inPeriod(date, from, to)) continue;
    const f = returnFacts(r);
    returnTaxable += f.taxable;
    returnTax += f.tax;
    if (!r.order_number) creditNoteNoRef += 1;
    const rmeta = d.hsnByItem.get(r.catalog_item_id ?? "");
    returnLines.push({
      key: r.id, kind: "return", date,
      doc: r.credit_note_number || r.id.slice(0, 8),
      party: r.customer_name || "Walk-in customer",
      rate: snapRate(r.gst_rate, f.tax, f.taxable),
      taxable: -f.taxable,
      tax: -f.tax,
      hsn: rmeta?.hsn || "", unit: rmeta?.unit || "", qty: -num(r.quantity), name: r.item_name || "",
      gstin: gstinByNumber.get(r.order_number || "") || "",
    });
  }

  const purchaseLines: GstLine[] = [];
  for (const p of d.purchases) {
    if (!inPeriod(p.date, from, to)) continue;
    const gst = round2(p.gst);
    if (gst <= 0) continue;
    purchaseLines.push({
      key: `purchase-${p.key}`, kind: "purchase", date: p.date,
      doc: p.reference || p.id.slice(0, 8),
      party: p.vendor_name || p.item,
      rate: snapRate(p.gst_rate, gst, round2(p.base)),
      taxable: round2(p.base),
      tax: gst,
    });
  }
  for (const e of d.opex) {
    const date = dateOfExpense(e);
    if (!inPeriod(date, from, to)) continue;
    const gst = gstOfExpense(e);
    if (gst <= 0) continue;
    const taxable = exGstOfExpense(e);
    purchaseLines.push({
      key: `expense-${e.id}`, kind: "purchase", date,
      doc: e.invoice_number || e.id.slice(0, 8),
      party: e.payee || e.category,
      rate: snapRate(e.gst_rate, gst, taxable),
      taxable, tax: gst,
    });
  }

  const outLines = [...salesLines, ...returnLines];
  const outBuckets = bucketize(outLines);
  const inBuckets = bucketize(purchaseLines);
  const outTaxable = round2(outLines.reduce((s, l) => s + l.taxable, 0));
  const outTax = round2(outLines.reduce((s, l) => s + l.tax, 0));
  const inTax = round2(purchaseLines.reduce((s, l) => s + l.tax, 0));
  const billNet = round2(billTaxable - returnTaxable);
  const billOut = round2(billOutputGst - returnTax);
  const reconciled = Math.abs(outTax - billOut) <= 0.05 && Math.abs(outTaxable - billNet) <= 1;

  if (missingNumber > 0) issues.push({ title: "Bills without an invoice number", detail: `${missingNumber} bill(s) in this period have no invoice number.` });
  if (creditNoteNoRef > 0) issues.push({ title: "Credit notes without a reference bill", detail: `${creditNoteNoRef} return line(s) have no original bill number.` });
  if (mismatched.length > 0) {
    issues.push({
      title: "Item tax does not add up to bill tax",
      detail: `${mismatched.length} bill(s) were reported at bill level: ${mismatched.slice(0, 8).join(", ")}${mismatched.length > 8 ? "..." : ""}`,
    });
  }
  if (!reconciled) {
    issues.push({
      title: "Totals do not tie",
      detail: `Tax by rate ${inr(outTax)} vs bill tax ${inr(billOut)}; taxable by rate ${inr(outTaxable)} vs bill taxable ${inr(billNet)}.`,
    });
  }

  const half = (n: number) => round2(n / 2);
  const cgstOut = half(outTax);
  const cgstIn = half(inTax);
  return {
    salesLines, returnLines, purchaseLines, outBuckets, inBuckets,
    outTaxable, outTax, inTax, billTaxable: billNet, billOutputGst: billOut,
    cgstOut, sgstOut: round2(outTax - cgstOut),
    cgstIn, sgstIn: round2(inTax - cgstIn),
    netPayable: round2(Math.max(0, outTax - inTax)),
    itcCarried: round2(Math.max(0, inTax - outTax)),
    issues,
    reconciled,
  };
}

// ---------------------------------------------------------------------------
// GSTR-1, HSN summary, documents issued, extra checks and tie-out
// ---------------------------------------------------------------------------

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[0-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const isValidGstin = (v: string) => GSTIN_RE.test(v);

export interface HsnRow {
  hsn: string;
  description: string;
  uqc: string;
  qty: number;
  value: number;
  taxable: number;
  rate: number;
  tax: number;
}

/** HSN summary. `segment` splits B2B (customer has a GSTIN) from B2C like the GST portal does. */
export function buildHsnSummary(g: GstReport, digits: number, segment: "b2b" | "b2c"): HsnRow[] {
  const lines = [...g.salesLines, ...g.returnLines].filter((l) => (segment === "b2b") === isValidGstin(l.gstin || ""));
  const m = new Map<string, HsnRow>();
  for (const l of lines) {
    const full = (l.hsn || "").replace(/\s/g, "");
    const hsn = full ? full.slice(0, digits) : "NA";
    const key = `${hsn}|${l.rate}`;
    const cur = m.get(key) ?? { hsn, description: l.name || "", uqc: "NOS", qty: 0, value: 0, taxable: 0, rate: l.rate, tax: 0 };
    cur.qty = round2(cur.qty + (l.qty ?? 0));
    cur.taxable = round2(cur.taxable + l.taxable);
    cur.tax = round2(cur.tax + l.tax);
    cur.value = round2(cur.taxable + cur.tax);
    m.set(key, cur);
  }
  return [...m.values()].sort((a, b) => a.hsn.localeCompare(b.hsn) || a.rate - b.rate);
}

export interface InvoiceRow { doc: string; date: string; gstin: string; party: string; rate: number; taxable: number; tax: number }

function groupByDocRate(lines: GstLine[]): InvoiceRow[] {
  const m = new Map<string, InvoiceRow>();
  for (const l of lines) {
    const key = `${l.doc}|${l.rate}`;
    const cur = m.get(key) ?? { doc: l.doc, date: l.date, gstin: l.gstin || "", party: l.party, rate: l.rate, taxable: 0, tax: 0 };
    cur.taxable = round2(cur.taxable + l.taxable);
    cur.tax = round2(cur.tax + l.tax);
    m.set(key, cur);
  }
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date) || a.doc.localeCompare(b.doc));
}

export interface DocSeries { prefix: string; from: string; to: string; total: number; cancelled: number; gaps: string[]; duplicates: string[] }

export interface Gstr1Report {
  b2b: InvoiceRow[];
  b2cByRate: GstBucket[];
  cdnr: InvoiceRow[];
  cdnur: InvoiceRow[];
  docs: DocSeries[];
  b2bTaxable: number;
  b2cTaxable: number;
}

export function buildGstr1(d: LedgerData, g: GstReport, from: string, to: string): Gstr1Report {
  const registered = (l: GstLine) => isValidGstin(l.gstin || "");
  const b2b = groupByDocRate(g.salesLines.filter(registered));
  const b2cLines = g.salesLines.filter((l) => !registered(l));
  const cdnr = groupByDocRate(g.returnLines.filter(registered));
  // Unregistered credit notes reduce the consolidated B2C figures in the same period.
  const cdnur = groupByDocRate(g.returnLines.filter((l) => !registered(l)));
  const b2cByRate = bucketize([...b2cLines, ...g.returnLines.filter((l) => !registered(l))]);

  // Documents issued: every bill number in the period, cancelled ones included.
  const series = new Map<string, { nums: number[]; width: number; cancelled: number; seen: Map<number, number> }>();
  for (const o of d.orders) {
    if (!inPeriod(dayOf(o.created_at), from, to) || !o.order_number) continue;
    const m = /^(.*?)(\d+)$/.exec(o.order_number);
    if (!m) continue;
    const s = series.get(m[1]) ?? { nums: [], width: m[2].length, cancelled: 0, seen: new Map() };
    const n = Number(m[2]);
    s.nums.push(n);
    s.seen.set(n, (s.seen.get(n) ?? 0) + 1);
    if (!isCountedSale(o)) s.cancelled += 1;
    series.set(m[1], s);
  }
  const docs: DocSeries[] = [...series.entries()].map(([prefix, s]) => {
    const uniq = [...new Set(s.nums)].sort((a, b) => a - b);
    const pad = (n: number) => `${prefix}${String(n).padStart(s.width, "0")}`;
    const gaps: string[] = [];
    for (let i = 1; i < uniq.length; i++) {
      for (let n = uniq[i - 1] + 1; n < uniq[i] && gaps.length < 50; n++) gaps.push(pad(n));
    }
    const duplicates = [...s.seen.entries()].filter(([, c]) => c > 1).map(([n]) => pad(n));
    return {
      prefix, from: pad(uniq[0]), to: pad(uniq[uniq.length - 1]),
      total: s.nums.length, cancelled: s.cancelled, gaps, duplicates,
    };
  });

  return {
    b2b, b2cByRate, cdnr, cdnur, docs,
    b2bTaxable: round2(g.salesLines.filter(registered).reduce((a, l) => a + l.taxable, 0)),
    b2cTaxable: round2(b2cLines.reduce((a, l) => a + l.taxable, 0)),
  };
}

export interface CheckItem { level: "error" | "warn"; title: string; detail: string }

/** Pharmacy checks on top of the basic validation (rate snapshot, HSN, GSTIN, numbering, tax maths). */
export function buildChecks(d: LedgerData, g: GstReport, r1: Gstr1Report, digits: number): CheckItem[] {
  const out: CheckItem[] = [];
  const list = (a: string[]) => `${a.slice(0, 6).join(", ")}${a.length > 6 ? "..." : ""}`;

  const noHsn = [...new Set(g.salesLines.filter((l) => !l.hsn).map((l) => l.doc))];
  if (noHsn.length) out.push({ level: "warn", title: "Missing HSN on bill lines", detail: `${noHsn.length} bill(s): ${list(noHsn)}. Add the HSN in Inventory for those medicines.` });

  const badHsn = [...new Set(g.salesLines.filter((l) => l.hsn && !/^\d{4,8}$/.test(l.hsn)).map((l) => `${l.name || l.doc} (${l.hsn})`))];
  if (badHsn.length) out.push({ level: "warn", title: "Invalid HSN", detail: `HSN must be 4 to 8 digits: ${list(badHsn)}.` });

  const short = [...new Set(g.salesLines.filter((l) => /^\d{4,8}$/.test(l.hsn || "") && (l.hsn || "").length < digits).map((l) => l.name || l.doc))];
  if (short.length) out.push({ level: "warn", title: `HSN shorter than ${digits} digits`, detail: list(short) });

  const noRate = [...new Set(g.salesLines.filter((l) => l.rate === 0 && !l.nilWithTax && l.taxable > 0 && !l.hsn).map((l) => l.name || l.doc))];
  if (noRate.length) out.push({ level: "warn", title: "Lines with no GST rate", detail: `Sold at 0% with no HSN: ${list(noRate)}. Confirm they are really nil-rated.` });

  const nilTax = [...new Set(g.salesLines.filter((l) => l.nilWithTax).map((l) => l.doc))];
  if (nilTax.length) out.push({ level: "error", title: "GST charged on a nil-rated item", detail: `${nilTax.length} bill(s): ${list(nilTax)}.` });

  const badGstin = [...new Set(g.salesLines.filter((l) => l.gstin && !isValidGstin(l.gstin)).map((l) => l.doc))];
  if (badGstin.length) out.push({ level: "error", title: "Invalid customer GSTIN", detail: `Reported as B2C until fixed: ${list(badGstin)}.` });

  const badMath = [...new Set([...g.salesLines, ...g.returnLines].filter((l) => l.rate > 0 && Math.abs(Math.abs(l.tax) - (Math.abs(l.taxable) * l.rate) / 100) > 0.05).map((l) => l.doc))];
  if (badMath.length) out.push({ level: "error", title: "Tax is not taxable value x rate", detail: list(badMath) });

  for (const s of r1.docs) {
    if (s.gaps.length) out.push({ level: "warn", title: `Invoice number gap in series ${s.prefix || "(no prefix)"}`, detail: `Missing: ${list(s.gaps)}.` });
    if (s.duplicates.length) out.push({ level: "error", title: `Duplicate invoice numbers in series ${s.prefix || "(no prefix)"}`, detail: list(s.duplicates) });
  }
  return out;
}

export interface TieOutRow { label: string; a: number; b: number; aName: string; bName: string; ok: boolean }

/** Ties the GST report to the P&L and to the Balance Sheet movement for the same period. */
export function buildTieOut(d: LedgerData, g: GstReport, from: string, to: string): TieOutRow[] {
  const pnl = buildPnl(d, from, to);
  const bsEnd = buildBalanceSheet(d, 0, to);
  const bsStart = buildBalanceSheet(d, 0, addDaysISO(from, -1));
  const row = (label: string, a: number, aName: string, b: number, bName: string, tol = 0.05): TieOutRow =>
    ({ label, a: round2(a), b: round2(b), aName, bName, ok: Math.abs(a - b) <= tol });
  return [
    row("Taxable sales", g.outTaxable, "GST report", pnl.netRevenue, "P&L net revenue", 1),
    row("Output GST", g.outTax, "GST report", pnl.gstOutput, "P&L"),
    row("Output GST", g.outTax, "GST report", bsEnd.gstOutput - bsStart.gstOutput, "Balance Sheet movement"),
    row("Input tax credit", g.inTax, "GST report", pnl.gstInput, "P&L"),
    row("Input tax credit", g.inTax, "GST report", bsEnd.gstInput - bsStart.gstInput, "Balance Sheet movement"),
  ];
}

/** GSTN-style GSTR-1 JSON for the offline upload tool. */
export function gstr1Json(r1: Gstr1Report, hsnB2b: HsnRow[], hsnB2c: HsnRow[], opts: { gstin: string; stateCode: string; from: string; to: string }) {
  const [y, m] = opts.to.split("-");
  const pos = opts.stateCode.padStart(2, "0");
  const itm = (r: { rate: number; taxable: number; tax: number }, i: number) => ({
    num: i + 1,
    itm_det: { rt: r.rate, txval: Math.abs(r.taxable), camt: round2(Math.abs(r.tax) / 2), samt: round2(Math.abs(r.tax) - round2(Math.abs(r.tax) / 2)), iamt: 0, csamt: 0 },
  });
  const docRows = (rows: InvoiceRow[]) => {
    const m2 = new Map<string, InvoiceRow[]>();
    for (const r of rows) m2.set(`${r.gstin}|${r.doc}`, [...(m2.get(`${r.gstin}|${r.doc}`) ?? []), r]);
    return [...m2.values()];
  };
  const dt = (iso: string) => iso.split("-").reverse().join("-");
  const b2bByCtin = new Map<string, unknown[]>();
  for (const parts of docRows(r1.b2b)) {
    const f = parts[0];
    const inv = {
      inum: f.doc, idt: dt(f.date), val: round2(parts.reduce((a, p) => a + p.taxable + p.tax, 0)),
      pos, rchrg: "N", inv_typ: "R", itms: parts.map(itm),
    };
    b2bByCtin.set(f.gstin, [...(b2bByCtin.get(f.gstin) ?? []), inv]);
  }
  const nt = (rows: InvoiceRow[]) => docRows(rows).map((parts) => ({
    nt_num: parts[0].doc, nt_dt: dt(parts[0].date), ntty: "C", val: round2(parts.reduce((a, p) => a + Math.abs(p.taxable + p.tax), 0)),
    pos, rchrg: "N", itms: parts.map(itm),
  }));
  const cdnrByCtin = new Map<string, unknown[]>();
  for (const n of docRows(r1.cdnr)) {
    const ctin = n[0].gstin;
    cdnrByCtin.set(ctin, [...(cdnrByCtin.get(ctin) ?? []), ...nt(n)]);
  }
  const hsnRow = (h: HsnRow, i: number, typ: string) => ({
    num: i + 1, hsn_sc: h.hsn, desc: h.description, uqc: h.uqc, qty: h.qty, txval: h.taxable,
    rt: h.rate, camt: round2(h.tax / 2), samt: round2(h.tax - round2(h.tax / 2)), iamt: 0, csamt: 0, typ,
  });
  return {
    gstin: opts.gstin, fp: `${m}${y}`,
    b2b: [...b2bByCtin.entries()].map(([ctin, inv]) => ({ ctin, inv })),
    b2cs: r1.b2cByRate.map((b) => ({
      sply_ty: "INTRA", typ: "OE", pos, rt: b.rate, txval: b.taxable,
      camt: round2(b.tax / 2), samt: round2(b.tax - round2(b.tax / 2)), iamt: 0, csamt: 0,
    })),
    cdnr: [...cdnrByCtin.entries()].map(([ctin, nt2]) => ({ ctin, nt: nt2 })),
    hsn: { data: [...hsnB2b.map((h, i) => hsnRow(h, i, "B2B")), ...hsnB2c.map((h, i) => hsnRow(h, hsnB2b.length + i, "B2C"))] },
    doc_issue: {
      doc_det: [{
        doc_num: 1, doc_typ: "Invoices for outward supply",
        docs: r1.docs.map((s, i) => ({ num: i + 1, from: s.from, to: s.to, totnum: s.total, cancel: s.cancelled, net_issue: s.total - s.cancelled })),
      }],
    },
  };
}
