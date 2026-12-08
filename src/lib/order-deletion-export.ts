import type { OrderDeletion } from "./order-deletion";
import { toast } from "@/hooks/use-toast";
import { saveNativeExport } from "@/lib/native-export";

export function filterDeletionRecords(rows: OrderDeletion[], status: string, search: string) {
  const query = search.toLowerCase();
  return rows.filter(row => (status === "all" || row.status === status) &&
    `${row.order_number} ${row.requested_by} ${row.reason}`.toLowerCase().includes(query));
}

function csvCell(value: unknown): string {
  const text = String(value ?? "");
  const safe = /^\s*[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function deletionRecordsCsv(rows: OrderDeletion[], currency = "INR"): string {
  const headers = ["Record ID", "Store ID", "Order ID", "Order number", "Status", "Order timestamp (ISO)",
    "Request / deletion timestamp (ISO)", "Review timestamp (ISO)", "Source", "Requested / deleted by",
    "Counter staff", "Reviewed by", `Order total (${currency})`, "Deletion reason", `Refund amount (${currency})`, "Refund method", `Dues reversed (${currency})`];
  const values = rows.map(r => [r.id, r.store_id, r.order_id, r.order_number, r.status, r.order_created_at,
    r.created_at, r.reviewed_at, r.source, r.requested_by, r.counter_name, r.reviewed_by,
    Number(r.order_amount || 0).toFixed(2), r.reason, Number(r.refund_amount || 0).toFixed(2),
    r.refund_method, Number(r.dues_reversed || 0).toFixed(2)]);
  return "\uFEFF" + [headers, ...values].map(row => row.map(csvCell).join(",")).join("\r\n");
}

export function downloadDeletionCsv(csv: string, filename: string) {
  void saveNativeExport(filename, new TextEncoder().encode(csv))
    .then((res) => {
      if (res.handled) {
        if (res.savedPath) {
          toast({ title: "Export saved", description: `Saved to ${res.savedPath}` });
        }
        return;
      }
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    })
    .catch((err) => {
      toast({
        title: "Export failed",
        description: err instanceof Error ? err.message : `Could not save ${filename}`,
        variant: "destructive",
      });
    });
}