/** Inventory-only choices; historical measured units remain untouched elsewhere. */
export const MEDICINE_UNITS = [
  { value: "pcs", label: "Pieces (pcs)" },
  { value: "pair", label: "Pair" },
  { value: "pack", label: "Pack" },
  { value: "others", label: "Others" },
] as const;

/** How the tax % is applied: added on top of the MRP, or already included in it. */
export const TAX_MODES = [
  { value: "exclusive", label: "Exclusive (tax added on top)" },
  { value: "inclusive", label: "Inclusive (tax inside MRP)" },
] as const;
export type TaxMode = (typeof TAX_MODES)[number]["value"];

/** HSN is mandatory for a new medicine: 4 to 8 digits (the GST report and GSTR-1 need it). */
export function medicineHsnError(hsn: string): string | null {
  const v = String(hsn ?? "").replace(/\s/g, "");
  if (!v) return "HSN code is required. Enter the 4 to 8 digit HSN of this medicine.";
  if (!/^\d{4,8}$/.test(v)) return "HSN must be 4 to 8 digits.";
  return null;
}

/** Tax mode defaults to inclusive (tax is inside the MRP) unless exclusive is chosen. */
export function medicineCommercialDetails(form: { cost_price: string; tax_mode: string }) {
  const raw = form.cost_price.trim();
  const cost = raw === "" ? NaN : Number(raw);
  return {
    cost_price: Number.isFinite(cost) && cost >= 0 ? cost : null,
    tax_mode: (form.tax_mode === "exclusive" ? "exclusive" : "inclusive") as TaxMode,
  };
}

/** Choices for the Add Medicine Payment and Vendor & Receipt tabs. */
export const PAYMENT_STATUSES = [
  { value: "full", label: "Full Paid", hint: "Entire purchase amount paid now." },
  { value: "advance", label: "Advance", hint: "Enter the advance paid now." },
  { value: "partial", label: "Partially Paid", hint: "Enter the amount paid now." },
  { value: "due", label: "On Due", hint: "Nothing paid now; the full amount is due." },
  { value: "credit", label: "Credit / Pay Later", hint: "Nothing paid now; payable later." },
  { value: "cheque_pending", label: "Cheque (uncleared)", hint: "Not counted as paid until the cheque clears." },
  { value: "return_pending", label: "Return / Refund Pending", hint: "Nothing paid now; a refund is pending." },
  { value: "adjusted", label: "Adjusted vs Balance", hint: "Settled against an existing balance." },
  { value: "free", label: "Free / Sample", hint: "No purchase cost." },
] as const;

export const PAYMENT_MODES = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "bank", label: "Bank / NEFT" },
  { value: "cheque", label: "Cheque" },
] as const;

export interface PurchaseForm {
  payment_status: string;
  payment_mode: string;
  payment_reference: string;
  payment_notes: string;
  amount_paid: string;
  vendor_name: string;
  vendor_type: string;
  receipt_number: string;
  receipt_date: string;
  cost_price: string;
  tax_mode: string;
  stock: string;
  stock_qty: string;
  gst_rate: string;
}

const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Cost x quantity, GST (added on top or taken out of an inclusive cost), and what is paid now versus due. */
export function medicinePurchaseTotals(form: PurchaseForm) {
  const quantityRaw = form.stock_qty.trim() !== "" ? Number(form.stock_qty) : Number(form.stock);
  const quantity = Number.isFinite(quantityRaw) && quantityRaw > 0 ? quantityRaw : 0;
  const costRaw = Number(form.cost_price);
  const cost = Number.isFinite(costRaw) && costRaw > 0 ? costRaw : 0;
  const taxRaw = Number(form.gst_rate);
  const taxPct = Number.isFinite(taxRaw) && taxRaw > 0 ? taxRaw : 0;
  const inclusive = form.tax_mode === "inclusive";
  const lineAmount = form.payment_status === "free" ? 0 : roundMoney(cost * quantity);
  const base = roundMoney(inclusive ? lineAmount / (1 + taxPct / 100) : lineAmount);
  const gst = roundMoney(inclusive ? lineAmount - base : (base * taxPct) / 100);
  const total = roundMoney(inclusive ? lineAmount : base + gst);
  const enteredRaw = Number(form.amount_paid);
  const entered = Number.isFinite(enteredRaw) && enteredRaw > 0 ? enteredRaw : 0;
  const paid = roundMoney(
    form.payment_status === "full" ? total
      : form.payment_status === "advance" || form.payment_status === "partial" ? Math.min(entered, total)
      : 0,
  );
  return { quantity, taxPct, base, gst, total, paid, balance: roundMoney(total - paid) };
}

/** Columns saved with each medicine for the Payment and Vendor & Receipt tabs. */
export function medicinePurchasePayload(form: PurchaseForm) {
  const totals = medicinePurchaseTotals(form);
  const text = (value: string) => value.trim() || null;
  return {
    payment_status: form.payment_status || null,
    payment_mode: form.payment_mode || null,
    payment_reference: text(form.payment_reference),
    payment_notes: text(form.payment_notes),
    amount_paid: totals.paid,
    purchase_total: totals.total,
    vendor_name: text(form.vendor_name),
    vendor_type: form.vendor_type || null,
    receipt_number: text(form.receipt_number),
    receipt_date: form.receipt_date || null,
  };
}

export function medicineDetails(form: { manufacturer: string; rack_location: string }) {
  return {
    manufacturer: form.manufacturer.trim() || null,
    rack_location: form.rack_location.trim() || null,
  };
}