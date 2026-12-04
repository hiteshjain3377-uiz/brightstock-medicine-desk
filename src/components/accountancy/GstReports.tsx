import { useMemo, useState, type ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, CheckCircle2, Download, Loader2, RefreshCw } from "lucide-react";
import { exportSheetsToExcel } from "@/lib/excel";
import { round2 } from "@/lib/money";
import { buildGst, dmy, inr, type GstBucket, type GstLine } from "@/lib/local-accounting";
import { useAccountingLedger } from "@/components/accountancy/useAccountingLedger";
import { AccountingPeriodFilter, defaultPeriod, periodLabel, type Period } from "@/components/accountancy/AccountingPeriodFilter";

const Th = ({ children, right }: { children: ReactNode; right?: boolean }) => (
  <th className={`px-3 py-2 text-xs font-medium text-muted-foreground whitespace-nowrap bg-muted/50 ${right ? "text-right" : "text-left"}`}>{children}</th>
);
const Td = ({ children, right, className = "" }: { children: ReactNode; right?: boolean; className?: string }) => (
  <td className={`px-3 py-2 text-sm whitespace-nowrap ${right ? "text-right tabular-nums" : ""} ${className}`}>{children}</td>
);

const Card2 = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card><CardContent className="p-4">
    <h3 className="text-sm font-semibold mb-3">{title}</h3>
    {children}
  </CardContent></Card>
);

const Kpi = ({ label, value, note, tone }: { label: string; value: number; note?: string; tone?: "warn" | "ok" }) => (
  <Card>
    <CardContent className="p-4 text-left">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`mt-1 text-lg sm:text-xl font-bold tabular-nums break-words ${tone === "warn" ? "text-primary" : tone === "ok" ? "text-green-600" : ""}`}>{inr(value)}</div>
      {note && <div className="mt-0.5 text-[11px] text-muted-foreground break-words">{note}</div>}
    </CardContent>
  </Card>
);

const RateTable = ({ buckets }: { buckets: GstBucket[] }) => {
  if (buckets.length === 0) return <div className="py-6 text-center text-sm text-muted-foreground">No entries for this period.</div>;
  const totals = buckets.reduce(
    (a, b) => ({ taxable: round2(a.taxable + b.taxable), tax: round2(a.tax + b.tax) }),
    { taxable: 0, tax: 0 },
  );
  const cgstTotal = round2(buckets.reduce((a, b) => a + b.tax / 2, 0));
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[520px]">
        <thead><tr><Th>Rate</Th><Th right>Taxable</Th><Th right>CGST</Th><Th right>SGST</Th><Th right>Total tax</Th></tr></thead>
        <tbody className="divide-y divide-border">
          {buckets.map((b) => (
            <tr key={b.rate}>
              <Td>{b.rate}%{b.rate > 0 && <span className="text-xs text-muted-foreground ml-1">(CGST {b.rate / 2}% + SGST {b.rate / 2}%)</span>}</Td>
              <Td right>{inr(b.taxable)}</Td>
              <Td right>{inr(b.tax / 2)}</Td>
              <Td right>{inr(round2(b.tax - b.tax / 2))}</Td>
              <Td right className="font-semibold">{inr(b.tax)}</Td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="border-t-2 border-border font-semibold">
          <Td>Total</Td><Td right>{inr(totals.taxable)}</Td><Td right>{inr(cgstTotal)}</Td>
          <Td right>{inr(round2(totals.tax - cgstTotal))}</Td><Td right>{inr(totals.tax)}</Td>
        </tr></tfoot>
      </table>
    </div>
  );
};

const LineRegister = ({ lines, empty }: { lines: GstLine[]; empty: string }) => {
  const sorted = useMemo(() => [...lines].sort((a, b) => a.date.localeCompare(b.date) || a.doc.localeCompare(b.doc)), [lines]);
  if (sorted.length === 0) return <div className="py-6 text-center text-sm text-muted-foreground">{empty}</div>;
  const totTaxable = round2(sorted.reduce((a, l) => a + l.taxable, 0));
  const totTax = round2(sorted.reduce((a, l) => a + l.tax, 0));
  return (
    <div className="overflow-auto max-h-[520px] rounded-md border border-border">
      <table className="w-full min-w-[760px]">
        <thead className="sticky top-0"><tr>
          <Th>Date</Th><Th>Document</Th><Th>Party</Th><Th right>Rate</Th><Th right>Taxable</Th><Th right>CGST</Th><Th right>SGST</Th><Th right>Total tax</Th>
        </tr></thead>
        <tbody className="divide-y divide-border">
          {sorted.map((l) => (
            <tr key={l.key}>
              <Td>{dmy(l.date)}</Td><Td>{l.doc}</Td><Td className="max-w-[180px] truncate">{l.party}</Td>
              <Td right>{l.rate}%</Td><Td right>{inr(l.taxable)}</Td><Td right>{inr(l.tax / 2)}</Td>
              <Td right>{inr(round2(l.tax - l.tax / 2))}</Td><Td right>{inr(l.tax)}</Td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="border-t-2 border-border font-semibold bg-muted/30">
          <Td>Total ({sorted.length})</Td><Td>{""}</Td><Td>{""}</Td><Td>{""}</Td>
          <Td right>{inr(totTaxable)}</Td><Td right>{inr(totTax / 2)}</Td><Td right>{inr(round2(totTax - totTax / 2))}</Td><Td right>{inr(totTax)}</Td>
        </tr></tfoot>
      </table>
    </div>
  );
};

export const GstReports = ({ storeId }: { storeId: string }) => {
  const { data, loading, error, reload } = useAccountingLedger(storeId);
  const [period, setPeriod] = useState<Period>(defaultPeriod);
  const [tab, setTab] = useState("summary");

  const g = useMemo(
    () => (data ? buildGst(data, period.from, period.to) : null),
    [data, period.from, period.to],
  );
  const label = periodLabel(period);
  const hasData = !!g && (g.salesLines.length > 0 || g.returnLines.length > 0 || g.purchaseLines.length > 0);

  // GSTR-3B style: the output and input GST are split equally into CGST and SGST.
  const cashCgst = g ? Math.max(0, round2(g.cgstOut - g.cgstIn)) : 0;
  const cashSgst = g ? Math.max(0, round2(g.sgstOut - g.sgstIn)) : 0;

  const exportExcel = () => {
    if (!g) return;
    const rateRows = (b: GstBucket[]) => b.map((x) => ({
      Rate: `${x.rate}%`, Taxable: round2(x.taxable), CGST: round2(x.tax / 2),
      SGST: round2(x.tax - x.tax / 2), "Total Tax": round2(x.tax),
    }));
    const lineRows = (lines: GstLine[]) => lines.map((l) => ({
      Date: dmy(l.date), Document: l.doc, Party: l.party, "Rate %": l.rate,
      Taxable: round2(l.taxable), CGST: round2(l.tax / 2), SGST: round2(l.tax - l.tax / 2), "Total Tax": round2(l.tax),
    }));
    exportSheetsToExcel([
      { name: "Summary", data: [
        { Metric: "Taxable sales (net of returns)", Value: round2(g.outTaxable) },
        { Metric: "Output GST", Value: round2(g.outTax) },
        { Metric: "Eligible ITC", Value: round2(g.inTax) },
        { Metric: "Net GST payable", Value: round2(g.netPayable) },
        { Metric: "ITC carried forward", Value: round2(g.itcCarried) },
        { Metric: "Reconciled", Value: g.reconciled ? "Yes" : "No" },
      ] },
      { name: "GSTR-3B", data: [
        { Section: "3.1(a) Outward taxable supplies", Taxable: round2(g.outTaxable), CGST: round2(g.cgstOut), SGST: round2(g.sgstOut) },
        { Section: "4 Eligible ITC", Taxable: round2(g.inTax), CGST: round2(g.cgstIn), SGST: round2(g.sgstIn) },
        { Section: "6.1 Tax payable in cash", Taxable: "", CGST: cashCgst, SGST: cashSgst },
      ] },
      { name: "Output by Rate", data: rateRows(g.outBuckets) },
      { name: "Input by Rate", data: rateRows(g.inBuckets) },
      { name: "Sales Register", data: lineRows(g.salesLines) },
      { name: "Credit Notes", data: lineRows(g.returnLines) },
      { name: "Purchase Register", data: lineRows(g.purchaseLines) },
    ], `GST_${period.from}_${period.to}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">GST Reports</h2>
          <p className="mt-1 text-sm text-muted-foreground break-words">
            GST on bills, returns and purchases for {label} ({dmy(period.from)} to {dmy(period.to)}).
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center min-w-0">
          <div className="col-span-2 min-w-0 md:w-auto">
            <AccountingPeriodFilter period={period} onChange={setPeriod} />
          </div>
          <Button variant="outline" size="sm" className="h-11 sm:h-9" onClick={reload} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button variant="default" size="sm" className="h-11 sm:h-9" onClick={exportExcel} disabled={loading || !hasData}>
            <Download className="w-4 h-4 mr-1" /> Export Excel
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive break-words">
          Could not read the local books: {error}
        </div>
      )}

      {loading && !g ? (
        <div className="py-12 text-center text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin inline mr-1" /> Loading...</div>
      ) : g && (
        <>
          {!hasData && (
            <div className="rounded-md border border-border bg-muted/40 p-3 text-sm break-words">
              <strong>Nil period.</strong> There are no bills, returns or GST purchases in {label}.
            </div>
          )}
          {hasData && !g.reconciled && (
            <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm flex flex-wrap items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              <span>Reconciliation failed: the tax by rate does not tie to the bill totals. See Checks.</span>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Taxable sales (net of returns)" value={g.outTaxable} />
            <Kpi label="Output GST" value={g.outTax} note={`CGST ${inr(g.cgstOut)} · SGST ${inr(g.sgstOut)}`} />
            <Kpi label="Eligible ITC" value={g.inTax} note="GST on purchases and expenses with a GST bill" />
            <Kpi
              label="Net GST payable"
              value={g.netPayable}
              tone={g.netPayable > 0 ? "warn" : "ok"}
              note={g.itcCarried > 0 ? `No cash to pay. ITC of ${inr(g.itcCarried)} carried forward.` : "Output GST less eligible ITC"}
            />
          </div>

          <Tabs value={tab} onValueChange={setTab}>
            <div className="overflow-x-auto -mx-1 px-1">
              <TabsList className="h-auto w-max justify-start flex-nowrap">
                <TabsTrigger value="summary">Summary</TabsTrigger>
                <TabsTrigger value="gstr3b">GSTR-3B</TabsTrigger>
                <TabsTrigger value="sales">Sales register</TabsTrigger>
                <TabsTrigger value="credit">Credit notes</TabsTrigger>
                <TabsTrigger value="purchases">Purchase register</TabsTrigger>
                <TabsTrigger value="checks">Checks</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="summary" className="mt-4 space-y-4">
              <div className="grid gap-4 lg:grid-cols-2">
                <Card2 title="Output tax by rate (bills less credit notes)"><RateTable buckets={g.outBuckets} /></Card2>
                <Card2 title="Input tax by rate (eligible ITC)"><RateTable buckets={g.inBuckets} /></Card2>
              </div>
            </TabsContent>

            <TabsContent value="gstr3b" className="mt-4 space-y-4">
              <Card2 title="GSTR-3B summary">
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full min-w-[520px]">
                    <thead><tr><Th>Description</Th><Th right>Taxable value</Th><Th right>IGST</Th><Th right>CGST</Th><Th right>SGST</Th></tr></thead>
                    <tbody className="divide-y divide-border">
                      <tr>
                        <Td className="whitespace-normal">3.1(a) Outward taxable supplies (bills less returns)</Td>
                        <Td right>{inr(g.outTaxable)}</Td><Td right>{inr(0)}</Td><Td right>{inr(g.cgstOut)}</Td><Td right>{inr(g.sgstOut)}</Td>
                      </tr>
                      <tr>
                        <Td className="whitespace-normal">4 Eligible ITC on purchases and expenses</Td>
                        <Td right>{inr(round2(g.purchaseLines.reduce((a, l) => a + l.taxable, 0)))}</Td>
                        <Td right>{inr(0)}</Td><Td right>{inr(g.cgstIn)}</Td><Td right>{inr(g.sgstIn)}</Td>
                      </tr>
                      <tr className="font-semibold bg-muted/30">
                        <Td className="whitespace-normal">6.1 Tax payable in cash (after ITC)</Td>
                        <Td right>{""}</Td><Td right>{inr(0)}</Td><Td right>{inr(cashCgst)}</Td><Td right>{inr(cashSgst)}</Td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Stores in this app bill within the state, so the tax is shown as CGST and SGST. IGST is zero.
                </p>
              </Card2>
            </TabsContent>

            <TabsContent value="sales" className="mt-4">
              <Card2 title="Sales register (bill lines)"><LineRegister lines={g.salesLines} empty="No bills in this period." /></Card2>
            </TabsContent>

            <TabsContent value="credit" className="mt-4">
              <Card2 title="Credit note register (customer returns)"><LineRegister lines={g.returnLines} empty="No customer returns in this period." /></Card2>
            </TabsContent>

            <TabsContent value="purchases" className="mt-4">
              <Card2 title="Purchase register (GST on purchases and expenses)"><LineRegister lines={g.purchaseLines} empty="No purchases or expenses with GST in this period." /></Card2>
            </TabsContent>

            <TabsContent value="checks" className="mt-4 space-y-4">
              <Card2 title="Reconciliation">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    {g.reconciled ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <AlertTriangle className="w-4 h-4 text-destructive" />}
                    <span>Tax by rate ties to bill totals: {inr(g.outTax)} vs {inr(g.billOutputGst)}</span>
                  </div>
                  <div className="text-muted-foreground break-words">Taxable by rate: {inr(g.outTaxable)} vs bill taxable {inr(g.billTaxable)}</div>
                </div>
              </Card2>
              <Card2 title="Validation">
                {g.issues.length === 0 ? (
                  <div className="py-4 text-center text-sm text-muted-foreground">No issues found for this period.</div>
                ) : (
                  <div className="space-y-2">
                    {g.issues.map((i, idx) => (
                      <div key={idx} className="rounded-md border border-border p-3 text-sm">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline">Warning</Badge>
                          <span className="font-medium break-words">{i.title}</span>
                        </div>
                        <div className="text-muted-foreground break-words">{i.detail}</div>
                      </div>
                    ))}
                  </div>
                )}
              </Card2>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
};
