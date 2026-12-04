import { useMemo, useState, type ChangeEvent } from "react";
import * as XLSX from "xlsx";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  dmy, inr, monthOfISO, normInvoiceNo, reconcileGstr2b, replaceGstr2bPeriod,
  type GstReport, type Gstr2bMatchRow, type Gstr2bRow, type LedgerData,
} from "@/lib/local-accounting";
import { parseGstr2bCsv, parseGstr2bJson, type ParsedGstr2b } from "@/lib/gstr2b-import";
import type { Period } from "@/components/accountancy/AccountingPeriodFilter";

const STATUS_LABEL: Record<Gstr2bMatchRow["status"], string> = {
  matched: "Matched",
  amount_differs: "Amount differs",
  not_in_books: "In GSTR-2B, not in books",
  not_in_2b: "In books, not in GSTR-2B",
};

const STATUS_ORDER: Gstr2bMatchRow["status"][] = ["not_in_2b", "amount_differs", "not_in_books", "matched"];

const Kpi = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div className="rounded-md border border-border p-3 min-w-0">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className="mt-1 text-lg font-bold tabular-nums break-words">{value}</div>
    {note && <div className="mt-0.5 text-[11px] text-muted-foreground break-words">{note}</div>}
  </div>
);

export function Gstr2bPanel({ storeId, data, g, period, reload }: {
  storeId: string;
  data: LedgerData;
  g: GstReport;
  period: Period;
  reload: () => void;
}) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const month = monthOfISO(period.from);

  const rows2b = useMemo(() => data.gstr2b.filter((r) => r.period === month), [data.gstr2b, month]);
  const recon = useMemo(
    () => reconcileGstr2b(g.purchaseLines.filter((l) => l.kind === "purchase" && l.tax > 0), rows2b),
    [g, rows2b],
  );
  const sorted = useMemo(
    () => [...recon.rows].sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.date.localeCompare(b.date)),
    [recon.rows],
  );

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const name = file.name.toLowerCase();
      let parsed: ParsedGstr2b;
      if (name.endsWith(".json")) {
        parsed = parseGstr2bJson(await file.text());
      } else if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const sheet = wb.SheetNames.find((n) => /^b2b$/i.test(n.trim())) ?? wb.SheetNames.find((n) => /b2b/i.test(n)) ?? wb.SheetNames[0];
        parsed = parseGstr2bCsv(XLSX.utils.sheet_to_csv(wb.Sheets[sheet]));
      } else {
        parsed = parseGstr2bCsv(await file.text());
      }
      if (parsed.rows.length === 0) throw new Error("No invoices were found in this file.");
      const target = parsed.period ?? month;
      const rows: Gstr2bRow[] = parsed.rows.map((r) => ({
        ...r,
        id: `${target}|${r.kind}|${r.gstin}|${normInvoiceNo(r.invoice_number)}`,
        period: target,
      }));
      await replaceGstr2bPeriod(storeId, target, rows);
      reload();
      toast({ title: `${rows.length} invoice(s) imported for ${monthOfISO(target) ? target : month}` });
    } catch (err) {
      toast({ title: "Could not import GSTR-2B", description: err instanceof Error ? err.message : "Check the file.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold">Import GSTR-2B</h3>
            <p className="mt-1 text-xs text-muted-foreground break-words">
              Download GSTR-2B for the return month from the GST portal and upload the JSON file (or the B2B sheet as Excel or CSV).
              Invoices are matched to the purchase and expense bills in your books by invoice number. Matching uses the GSTR-2B for {month} and the books for the period above.
            </p>
          </div>
          <input
            type="file"
            accept=".json,.csv,.xlsx,.xls"
            disabled={busy}
            onChange={onFile}
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2"
          />
        </CardContent>
      </Card>

      {rows2b.length === 0 ? (
        <div className="rounded-md border border-border bg-muted/40 p-4 text-sm text-muted-foreground break-words">
          No GSTR-2B imported for {month} yet.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Matched" value={String(recon.matched)} />
            <Kpi label="Amount differs" value={String(recon.amountDiffers)} note="Tax in GSTR-2B and books differ" />
            <Kpi label="In GSTR-2B, not in books" value={String(recon.notInBooks)} note={`Tax ${inr(recon.twoBNotBooked)}`} />
            <Kpi label="In books, not in GSTR-2B" value={String(recon.notIn2b)} note="Not claimable until the supplier files" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Kpi label="ITC claimable now (rule 36(4))" value={inr(recon.itcEligible)} note="Lower of books and GSTR-2B for matched invoices" />
            <Kpi label="ITC at risk" value={inr(recon.itcAtRisk)} note="GST on bills the supplier has not reported" />
          </div>
          <Card>
            <CardContent className="p-4">
              <h3 className="text-sm font-semibold mb-3">Invoice matching</h3>
              {sorted.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted-foreground">Nothing to match.</div>
              ) : (
                <div className="overflow-auto max-h-[520px] rounded-md border border-border">
                  <table className="w-full min-w-[820px] text-sm">
                    <thead className="sticky top-0">
                      <tr className="bg-muted/50 text-xs text-muted-foreground">
                        <th className="px-3 py-2 text-left whitespace-nowrap">Status</th>
                        <th className="px-3 py-2 text-left whitespace-nowrap">Invoice</th>
                        <th className="px-3 py-2 text-left whitespace-nowrap">Party</th>
                        <th className="px-3 py-2 text-left whitespace-nowrap">Date</th>
                        <th className="px-3 py-2 text-right whitespace-nowrap">Tax per GSTR-2B</th>
                        <th className="px-3 py-2 text-right whitespace-nowrap">Tax per books</th>
                        <th className="px-3 py-2 text-right whitespace-nowrap">Difference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {sorted.map((r, i) => (
                        <tr key={`${r.status}-${r.invoice_number}-${i}`}>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <Badge variant={r.status === "matched" ? "secondary" : r.status === "amount_differs" ? "destructive" : "outline"}>
                              {STATUS_LABEL[r.status]}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">{r.invoice_number || "-"}</td>
                          <td className="px-3 py-2 max-w-[180px] truncate">{r.party || "-"}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{r.date ? dmy(r.date) : "-"}</td>
                          <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(r.tax2b)}</td>
                          <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(r.taxBooks)}</td>
                          <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(r.tax2b - r.taxBooks)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
