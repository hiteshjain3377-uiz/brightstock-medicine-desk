export type ExpenseSource = {
  expense_type?: string | null;
  category?: string | null;
  amount?: number | string | null;
  tax_amount?: number | string | null;
  notes?: string | null;
  line_items?: unknown;
  expense_date?: string;
  vendor_name?: string | null;
};

export function expenseSpendType(row: ExpenseSource) {
  if (row.category === "Vendor Settlement" || row.expense_type === "settlement" || row.expense_type === "vendor") return "payment";
  if (row.expense_type === "inventory") return "inventory";
  if (row.expense_type === "raw_material") return "raw_material";
  return "operational";
}

export function expensePaymentStatus(notes?: string | null) {
  const due = Number(notes?.match(/DUE:\s*(\d+(?:\.\d+)?)/i)?.[1] || 0);
  const paid = Number(notes?.match(/PAID:\s*(\d+(?:\.\d+)?)/i)?.[1] || 0);
  return due > 0 ? (paid > 0 ? "Partially Paid" : "Unpaid") : "Paid";
}

export function expenseAmounts(row: ExpenseSource) {
  const total = Number(row.amount) || 0;
  const gst = Number(row.tax_amount) || 0;
  return { total, gst, base: total - gst };
}

export function rawMaterialBreakdown(rows: ExpenseSource[], by: "item" | "vendor" | "month") {
  const totals = new Map<string, number>();
  const add = (name: string, value: number) => totals.set(name, (totals.get(name) || 0) + value);
  for (const row of rows) {
    const total = expenseAmounts(row).total;
    if (by !== "item") {
      add(by === "vendor" ? row.vendor_name || "Unassigned" : row.expense_date?.slice(0, 7) || "Unknown", total);
      continue;
    }
    const lines = Array.isArray(row.line_items) ? row.line_items.filter((line) => line && typeof line === "object") : [];
    if (!lines.length) { add("Unspecified", total); continue; }
    // Allocate the recorded GST-inclusive total proportionally; never count it twice.
    const weights = lines.map((line) => Math.max(0, (Number(line.qty) || 0) * (Number(line.rate) || 0) * (1 + (Number(line.gst) || 0) / 100)));
    const sum = weights.reduce((s, n) => s + n, 0);
    lines.forEach((line, i) => add(String(line.name || "Unspecified"), total * (sum > 0 ? weights[i] / sum : 1 / lines.length)));
  }
  return Array.from(totals, ([name, total]) => ({ name, total })).sort((a, b) => by === "month" ? a.name.localeCompare(b.name) : b.total - a.total);
}