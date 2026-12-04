import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Download, Loader2, RefreshCw } from "lucide-react";
import { exportSheetsToExcel } from "@/lib/excel";
import { round2 } from "@/lib/money";
import { buildPnl, dmy, inr, pct } from "@/lib/local-accounting";
import { useAccountingLedger } from "@/components/accountancy/useAccountingLedger";
import { AccountingPeriodFilter, defaultPeriod, periodLabel, type Period } from "@/components/accountancy/AccountingPeriodFilter";

type StmtKind = "line" | "sub" | "indent" | "total";
interface StmtRow { key: string; label: string; value: number; kind: StmtKind }

const rowTone = (k: StmtKind) =>
  k === "total" ? "bg-muted/40 font-bold" : k === "sub" ? "font-semibold" : k === "indent" ? "text-muted-foreground" : "";

const Kpi = ({ label, value, note, loss }: { label: string; value: number; note?: string; loss?: boolean }) => (
  <Card>
    <CardContent className="p-4 text-left">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`mt-1 text-lg sm:text-xl font-bold tabular-nums break-words ${loss ? "text-destructive" : ""}`}>{inr(value)}</div>
      {note && <div className="mt-0.5 text-[11px] text-muted-foreground break-words">{note}</div>}
    </CardContent>
  </Card>
);

export const PnlStatement = ({ storeId }: { storeId: string }) => {
  const { data, loading, error, reload } = useAccountingLedger(storeId);
  const [period, setPeriod] = useState<Period>(defaultPeriod);

  const pnl = useMemo(
    () => (data ? buildPnl(data, period.from, period.to) : null),
    [data, period.from, period.to],
  );
  const label = periodLabel(period);
  const hasActivity = !!pnl && (pnl.bills > 0 || pnl.returns > 0 || pnl.opexTotal > 0);

  const statement: StmtRow[] = pnl
    ? [
      { key: "sales", label: "Sales (ex. GST)", value: pnl.grossSales, kind: "line" },
      { key: "returns", label: "Less: Customer returns (ex. GST)", value: -pnl.returns, kind: "line" },
      { key: "net", label: "Net revenue", value: pnl.netRevenue, kind: "sub" },
      { key: "cogs", label: "Less: Cost of medicines sold", value: -pnl.cogs, kind: "line" },
      { key: "gp", label: "Gross profit", value: pnl.grossProfit, kind: "sub" },
      { key: "opex", label: "Less: Operating expenses", value: -pnl.opexTotal, kind: "sub" },
      ...pnl.opexLines.map((l) => ({ key: `opex:${l.category}`, label: l.category, value: -l.amount, kind: "indent" as StmtKind })),
      { key: "np", label: "Net profit", value: pnl.netProfit, kind: "total" },
    ]
    : [];

  const shareOfRevenue = (v: number) =>
    pnl && pnl.netRevenue !== 0 ? round2((Math.abs(v) / Math.abs(pnl.netRevenue)) * 100) : null;

  const exportExcel = () => {
    if (!pnl) return;
    exportSheetsToExcel(
      [
        {
          name: "P&L",
          data: statement.map((r) => ({
            Line: `${r.kind === "indent" ? "   " : ""}${r.label}`,
            Amount: round2(r.value),
            "% of net revenue": shareOfRevenue(r.value) ?? "",
          })),
          cols: [{ wch: 40 }, { wch: 16 }, { wch: 18 }],
        },
        {
          name: "Expenses by Category",
          data: pnl.opexLines.map((l) => ({ Category: l.category, Entries: l.count, "Amount (ex. GST)": round2(l.amount) })),
          cols: [{ wch: 36 }, { wch: 10 }, { wch: 18 }],
        },
        {
          name: "Expenses by Vendor",
          data: pnl.vendors.map((v) => ({
            Vendor: v.name,
            "Purchases (incl. GST)": round2(v.spend.purchases),
            "Payments (expenses)": round2(v.spend.payments),
            Total: round2(v.spend.total),
            "Still due": round2(v.spend.dues),
          })),
          cols: [{ wch: 30 }, { wch: 20 }, { wch: 20 }, { wch: 14 }, { wch: 14 }],
        },
      ],
      `PnL_${period.from}_${period.to}.xlsx`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">P&amp;L Statement</h2>
          <p className="mt-1 text-sm text-muted-foreground break-words">
            Profit and loss for {label} ({dmy(period.from)} to {dmy(period.to)}). Amounts exclude GST.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center min-w-0">
          <div className="col-span-2 min-w-0 md:w-auto">
            <AccountingPeriodFilter period={period} onChange={setPeriod} />
          </div>
          <Button variant="outline" size="sm" className="h-11 sm:h-9" onClick={reload} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button variant="default" size="sm" className="h-11 sm:h-9" onClick={exportExcel} disabled={loading || !hasActivity}>
            <Download className="w-4 h-4 mr-1" /> Export Excel
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive break-words">
          Could not read the local books: {error}
        </div>
      )}

      {loading && !pnl ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin inline mr-1" /> Loading...
        </div>
      ) : pnl && (
        <>
          {pnl.netProfit < 0 && hasActivity && (
            <Card className="border-destructive/50 bg-destructive/10">
              <CardContent className="p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                <div className="text-sm text-destructive min-w-0">
                  <div className="font-semibold break-words">Net loss for {label}: {inr(pnl.netProfit)}</div>
                  <div className="break-words">Expenses are higher than net revenue in this period.</div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Net revenue" value={pnl.netRevenue} note={`${pnl.bills} bill(s)`} />
            <Kpi label="Gross profit" value={pnl.grossProfit} note={`${pct(pnl.netRevenue !== 0 ? (pnl.grossProfit / pnl.netRevenue) * 100 : null)} margin`} loss={pnl.grossProfit < 0} />
            <Kpi label="Operating expenses" value={pnl.opexTotal} note={`${pct(pnl.netRevenue !== 0 ? (pnl.opexTotal / pnl.netRevenue) * 100 : null)} of net revenue`} />
            <Kpi label="Net profit" value={pnl.netProfit} note={`${pct(pnl.netRevenue !== 0 ? (pnl.netProfit / pnl.netRevenue) * 100 : null)} margin`} loss={pnl.netProfit < 0} />
          </div>

          <Card>
            <CardContent className="p-4">
              <h3 className="text-sm font-semibold mb-3">Statement</h3>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="bg-muted/50 text-xs text-muted-foreground">
                      <th className="px-3 py-2 text-left font-medium">Line</th>
                      <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Amount</th>
                      <th className="px-3 py-2 text-right font-medium whitespace-nowrap">% of net revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {statement.map((r) => (
                      <tr key={r.key} className={rowTone(r.kind)}>
                        <td className={`px-3 py-2 break-words ${r.kind === "indent" ? "pl-8" : ""}`}>{r.label}</td>
                        <td className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${r.kind === "total" && r.value < 0 ? "text-destructive" : ""}`}>{inr(r.value)}</td>
                        <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap text-muted-foreground">{pct(shareOfRevenue(r.value))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!hasActivity && (
                <div className="py-6 text-center text-sm text-muted-foreground">No sales or expenses in this period.</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <h3 className="text-sm font-semibold mb-3">Expenses by vendor</h3>
              {pnl.vendors.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted-foreground">No vendor purchases or payments in this period.</div>
              ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="bg-muted/50 text-xs text-muted-foreground">
                        <th className="px-3 py-2 text-left font-medium">Vendor</th>
                        <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Purchases</th>
                        <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Payments</th>
                        <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Total</th>
                        <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Still due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {pnl.vendors.map((v) => (
                        <tr key={v.id}>
                          <td className="px-3 py-2 break-words">{v.name}</td>
                          <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(v.spend.purchases)}</td>
                          <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(v.spend.payments)}</td>
                          <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap font-medium">{inr(v.spend.total)}</td>
                          <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(v.spend.dues)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-2 text-xs text-muted-foreground">Vendor purchases are shown for reference. Only medicines sold are expensed as cost of goods.</p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};
