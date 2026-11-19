import * as XLSX from "xlsx";
import { format } from "date-fns";
import { supabase } from "@/lib/supabase";

async function readAllPages<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const size = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await fetchPage(from, from + size - 1);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < size) return out;
  }
}

const n = (v: unknown) => Number(Number(v || 0).toFixed(2));

const paymentLabel = (o: any): string => {
  const method = String(o.payment_method || "").toLowerCase();
  if (o.payment_breakdown) {
    try {
      const b = typeof o.payment_breakdown === "string" ? JSON.parse(o.payment_breakdown) : o.payment_breakdown;
      const parts = Object.entries(b || {})
        .filter(([, v]) => Number(v) > 0)
        .map(([k, v]) => `${k.toUpperCase()}: ${Number(v).toFixed(2)}`);
      if (parts.length) return parts.join(", ");
    } catch {
      /* fall through to the plain method */
    }
  }
  return method ? method.toUpperCase() : "-";
};

const billTypeLabel = (t: any): string => {
  const v = String(t || "").trim().toLowerCase();
  if (!v || v === "dine_in" || v === "dine-in" || v === "walk_in" || v === "walk-in") return "Walk-in";
  if (v === "takeaway" || v === "take_away") return "Walk-in (Packed)";
  if (v === "delivery") return "Delivery";
  if (v === "pickup") return "Pickup";
  return v.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
};

/**
 * Downloads every bill between two instants (the business-day window of the
 * selected dates) with the details needed to file a GST return.
 * Returns the number of bills exported.
 */
export async function exportGstReturn(opts: {
  storeId: string;
  storeName?: string | null;
  fromIso: string;
  toIso: string;
  fromLabel: string;
  toLabel: string;
  currency: string;
}): Promise<number> {
  const { storeId, storeName, fromIso, toIso, fromLabel, toLabel, currency } = opts;

  const orders = await readAllPages<any>((from, to) =>
    supabase
      .from("medico_orders")
      .select("*")
      .eq("store_id", storeId)
      .gte("created_at", fromIso)
      .lt("created_at", toIso)
      .neq("status", "deleted")
      .in("status", ["accepted", "completed", "preparing", "ready", "served"])
      .order("created_at")
      .order("id")
      .range(from, to),
  );

  if (!orders.length) return 0;

  const rows = orders.map((o: any, i: number) => {
    const total = Number(o.total_amount || 0);
    const tax = Number(o.tax_amount || 0);
    return {
      "S.No": i + 1,
      "Invoice / Order No": o.order_number || "",
      "Date": o.created_at ? format(new Date(o.created_at), "dd/MM/yyyy") : "",
      "Time": o.created_at ? format(new Date(o.created_at), "hh:mm a") : "",
      "Customer Name": /^walk[\s_-]?in$/i.test(String(o.customer_name || "").trim()) ? "" : String(o.customer_name || "").trim(),
      "Customer Phone": o.customer_phone || "",
      "Customer GSTIN": o.customer_gst_number || "",
      "Bill Type": billTypeLabel(o.order_type),
      "Counter": o.counter_name || "",
      "Payment Mode": paymentLabel(o),
      "Payment Status": String(o.payment_status || "").toUpperCase(),
      "Subtotal": n(o.subtotal),
      "Discount": n(o.discount_amount),
      "Taxable Value": n(total - tax),
      "CGST": n(tax / 2),
      "SGST": n(tax / 2),
      "Total GST": n(tax),
      "Round Off": n(o.round_off),
      "Invoice Total": n(total),
      "Amount Paid": n(o.payment_status === "paid" ? total : o.amount_paid),
      "Due Amount": n(o.due_amount),
    };
  });

  const sum = (key: string) => n(rows.reduce((s: number, r: any) => s + Number(r[key] || 0), 0));
  rows.push({
    "S.No": "" as any,
    "Invoice / Order No": "TOTAL",
    "Date": "", "Time": "", "Customer Name": "", "Customer Phone": "", "Customer GSTIN": "",
    "Bill Type": "", "Counter": "", "Payment Mode": "", "Payment Status": "",
    "Subtotal": sum("Subtotal"),
    "Discount": sum("Discount"),
    "Taxable Value": sum("Taxable Value"),
    "CGST": sum("CGST"),
    "SGST": sum("SGST"),
    "Total GST": sum("Total GST"),
    "Round Off": sum("Round Off"),
    "Invoice Total": sum("Invoice Total"),
    "Amount Paid": sum("Amount Paid"),
    "Due Amount": sum("Due Amount"),
  });

  const info = [
    { Field: "Store", Value: storeName || "" },
    { Field: "Period", Value: fromLabel === toLabel ? fromLabel : `${fromLabel} to ${toLabel}` },
    { Field: "Currency", Value: currency },
    { Field: "Total Bills", Value: orders.length },
    { Field: "Note", Value: "CGST and SGST are shown as an equal split of the GST collected on each bill." },
    { Field: "Generated", Value: format(new Date(), "dd/MM/yyyy hh:mm a") },
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [
    { wch: 6 }, { wch: 20 }, { wch: 12 }, { wch: 10 }, { wch: 22 }, { wch: 15 }, { wch: 18 },
    { wch: 14 }, { wch: 12 }, { wch: 24 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 14 },
    { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "Bills");
  const wsInfo = XLSX.utils.json_to_sheet(info);
  wsInfo["!cols"] = [{ wch: 16 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, wsInfo, "Report Info");

  const safe = (s: string) => s.replace(/[^0-9A-Za-z]/g, "");
  XLSX.writeFile(wb, `Export_Bills_${safe(fromLabel)}${fromLabel === toLabel ? "" : `_to_${safe(toLabel)}`}.xlsx`);
  return orders.length;
}
