import { useMemo, useState, type ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Printer, Save, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { uuid } from "@/data/indexeddb/db";
import { printHtmlDocument } from "@/lib/print-html";
import { round2 } from "@/lib/money";
import { todayISO } from "@/lib/local-expenses";
import {
  deletePurchaseReturn, dmy, filingForDate, inPeriod, inr, monthLabelOf, nextDebitNoteNumber,
  purchaseReturnError, purchaseReturnFacts, savePurchaseReturn, type LedgerData, type PurchaseReturnRow,
} from "@/lib/local-accounting";
import type { Period } from "@/components/accountancy/AccountingPeriodFilter";

const RATES = ["0", "5", "12", "18", "28"];
const REFUND_MODES = ["Cash", "UPI", "Bank", "Cheque", "Adjust vendor balance"];

interface ReturnForm {
  date: string;
  vendor: string;
  bill: string;
  item: string;
  qty: string;
  taxable: string;
  rate: string;
  refund: string;
  mode: string;
  reason: string;
}

const blankForm = (): ReturnForm => ({
  date: todayISO(), vendor: "", bill: "", item: "", qty: "", taxable: "", rate: "12", refund: "", mode: "Cash", reason: "",
});

const escHtml = (v: unknown) =>
  String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function storeNameFromDevice(): string {
  try {
    return String(JSON.parse(localStorage.getItem("currentStore") || "null")?.name || "");
  } catch {
    return "";
  }
}

function debitNoteHtml(r: PurchaseReturnRow): string {
  const f = purchaseReturnFacts(r);
  const line = (label: string, value: string) =>
    `<tr><td>${escHtml(label)}</td><td style="text-align:right">${escHtml(value)}</td></tr>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Debit Note ${escHtml(r.debit_note_number)}</title>
<style>body{font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#000;margin:24px}h1{font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:12px}td{padding:6px;border-bottom:1px solid #ccc}.muted{color:#555}</style></head><body>
<h1>DEBIT NOTE</h1>
<div class="muted">${escHtml(storeNameFromDevice())}</div>
<p><strong>Debit note no.:</strong> ${escHtml(r.debit_note_number)} &nbsp; <strong>Date:</strong> ${escHtml(dmy(r.return_date))}</p>
<p><strong>To:</strong> ${escHtml(r.vendor_name)}${r.purchase_reference ? ` &nbsp; <strong>Against bill:</strong> ${escHtml(r.purchase_reference)}` : ""}</p>
<table>
${line(`Taxable value of goods returned${r.item_name ? ` (${r.item_name}${r.quantity ? `, qty ${r.quantity}` : ""})` : ""}`, inr(f.taxable))}
${line(`GST @ ${r.gst_rate}%`, inr(f.tax))}
${line("Total value of return", inr(f.total))}
${line("Refund received", inr(f.refund))}
${line("Reduction in amount payable to vendor", inr(f.payableReduction))}
</table>
${r.reason ? `<p><strong>Reason:</strong> ${escHtml(r.reason)}</p>` : ""}
<p class="muted" style="margin-top:32px">Authorised signatory</p>
</body></html>`;
}

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="space-y-1.5 min-w-0">
    <Label className="text-xs">{label}</Label>
    {children}
  </div>
);

export function PurchaseReturnsPanel({ storeId, data, period, reload }: {
  storeId: string;
  data: LedgerData;
  period: Period;
  reload: () => void;
}) {
  const { toast } = useToast();
  const [f, setF] = useState<ReturnForm>(blankForm);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<ReturnForm>) => setF((s) => ({ ...s, ...patch }));

  const taxable = round2(Number(f.taxable) || 0);
  const rate = Number(f.rate) || 0;
  const tax = round2((taxable * rate) / 100);
  const debitNo = nextDebitNoteNumber(data.purchaseReturns);
  const lockedFor = filingForDate(data.filings, f.date);

  const rows = useMemo(
    () => data.purchaseReturns
      .filter((r) => inPeriod(r.return_date, period.from, period.to))
      .sort((a, b) => b.return_date.localeCompare(a.return_date) || b.created_at.localeCompare(a.created_at)),
    [data.purchaseReturns, period.from, period.to],
  );

  const save = async () => {
    const row: PurchaseReturnRow = {
      id: uuid(),
      return_date: f.date,
      debit_note_number: debitNo,
      vendor_name: f.vendor.trim(),
      purchase_reference: f.bill.trim(),
      item_name: f.item.trim(),
      quantity: Number(f.qty) || 0,
      taxable_amount: taxable,
      gst_rate: rate,
      tax_amount: tax,
      refund_amount: Number(f.refund) || 0,
      refund_mode: f.mode,
      reason: f.reason.trim(),
      created_at: new Date().toISOString(),
    };
    const err = purchaseReturnError(row);
    if (err) { toast({ title: err, variant: "destructive" }); return; }
    setBusy(true);
    try {
      await savePurchaseReturn(storeId, row);
      setF(blankForm());
      toast({ title: `Debit note ${debitNo} saved` });
      reload();
    } catch (e) {
      toast({ title: "Debit note not saved", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this debit note?")) return;
    try {
      await deletePurchaseReturn(storeId, id);
      toast({ title: "Debit note deleted" });
      reload();
    } catch (e) {
      toast({ title: "Could not delete", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">New debit note (purchase return)</h3>
            <p className="mt-1 text-xs text-muted-foreground break-words">
              Goods sent back to a vendor. Their GST comes off your input credit. The value comes off what you owe the vendor, except any amount refunded to you now.
            </p>
          </div>
          {lockedFor && (
            <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm break-words">
              GST for {monthLabelOf(lockedFor.id)} is filed and locked. Pick a date in an open month.
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Return date">
              <Input type="date" className="text-base" value={f.date} onChange={(e) => set({ date: e.target.value })} />
            </Field>
            <Field label="Debit note no.">
              <div className="h-10 flex items-center text-sm font-medium tabular-nums">{debitNo}</div>
            </Field>
            <Field label="Vendor name">
              <Input className="text-base" maxLength={120} value={f.vendor} onChange={(e) => set({ vendor: e.target.value })} />
            </Field>
            <Field label="Original purchase bill no.">
              <Input className="text-base" maxLength={60} value={f.bill} onChange={(e) => set({ bill: e.target.value })} />
            </Field>
            <Field label="Item returned">
              <Input className="text-base" maxLength={120} value={f.item} onChange={(e) => set({ item: e.target.value })} />
            </Field>
            <Field label="Quantity returned">
              <Input type="number" min="0" step="1" className="text-base" value={f.qty} onChange={(e) => set({ qty: e.target.value })} />
            </Field>
            <Field label="Taxable value (before GST)">
              <Input type="number" min="0" step="0.01" className="text-base" value={f.taxable} onChange={(e) => set({ taxable: e.target.value })} />
            </Field>
            <Field label="GST %">
              <Select value={f.rate} onValueChange={(v) => set({ rate: v })}>
                <SelectTrigger className="text-base"><SelectValue /></SelectTrigger>
                <SelectContent>{RATES.map((r) => <SelectItem key={r} value={r}>{r}%</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="GST amount">
              <div className="h-10 flex items-center text-sm tabular-nums">{inr(tax)}</div>
            </Field>
            <Field label="Refund received now">
              <Input type="number" min="0" step="0.01" className="text-base" value={f.refund} onChange={(e) => set({ refund: e.target.value })} />
            </Field>
            <Field label="Refund mode">
              <Select value={f.mode} onValueChange={(v) => set({ mode: v })}>
                <SelectTrigger className="text-base"><SelectValue /></SelectTrigger>
                <SelectContent>{REFUND_MODES.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Reason">
              <Input className="text-base" maxLength={200} value={f.reason} onChange={(e) => set({ reason: e.target.value })} />
            </Field>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground break-words">
              Return value {inr(round2(taxable + tax))}. Reduces what you owe the vendor by {inr(round2(taxable + tax - Math.min(taxable + tax, Number(f.refund) || 0)))}.
            </p>
            <Button onClick={save} disabled={busy || !!lockedFor}>
              <Save className="h-4 w-4 mr-2" /> Save debit note
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <h3 className="text-sm font-semibold mb-3">Debit notes in this period</h3>
          {rows.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">No purchase returns in this period.</div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full min-w-[880px] text-sm">
                <thead>
                  <tr className="bg-muted/50 text-xs text-muted-foreground">
                    <th className="px-3 py-2 text-left whitespace-nowrap">Date</th>
                    <th className="px-3 py-2 text-left whitespace-nowrap">Debit note</th>
                    <th className="px-3 py-2 text-left whitespace-nowrap">Vendor</th>
                    <th className="px-3 py-2 text-left whitespace-nowrap">Bill</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">Taxable</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">GST</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">Total</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">Refund</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">Reduces payable</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => {
                    const x = purchaseReturnFacts(r);
                    const isLocked = !!filingForDate(data.filings, r.return_date);
                    return (
                      <tr key={r.id}>
                        <td className="px-3 py-2 whitespace-nowrap">{dmy(r.return_date)}</td>
                        <td className="px-3 py-2 whitespace-nowrap font-medium">{r.debit_note_number}</td>
                        <td className="px-3 py-2 max-w-[160px] truncate">{r.vendor_name}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{r.purchase_reference || "-"}</td>
                        <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(x.taxable)}</td>
                        <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(x.tax)}</td>
                        <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(x.total)}</td>
                        <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(x.refund)}</td>
                        <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(x.payableReduction)}</td>
                        <td className="px-3 py-2">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" aria-label="Print debit note" onClick={() => printHtmlDocument(debitNoteHtml(r))}>
                              <Printer className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" aria-label="Delete debit note" disabled={isLocked} onClick={() => remove(r.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
