import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePresetDropdown } from "@/components/store/DatePresetDropdown";
import { AlertTriangle, CheckCircle2, Download, Loader2, RefreshCw } from "lucide-react";
import { exportSheetsToExcel } from "@/lib/excel";
import { round2 } from "@/lib/money";
import { buildBalanceSheet, dmy, inr, parseDay, ymd } from "@/lib/local-accounting";
import { todayISO } from "@/lib/local-expenses";
import { useAccountingLedger } from "@/components/accountancy/useAccountingLedger";

const CAPITAL_KEY = (storeId: string) => `acc_opening_capital_${storeId}`;

type Line = [label: string, value: number];

const Section = ({ title, total, lines, tone }: { title: string; total: number; lines: Line[]; tone: "success" | "warn" | "info" }) => (
  <Card>
    <CardContent className="p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground mb-3">{title}</div>
      <div className="space-y-2">
        {lines.map(([label, value]) => (
          <div key={label} className="flex justify-between items-center gap-3 rounded-lg border border-border p-3 text-sm">
            <span className="text-muted-foreground min-w-0 break-words">{label}</span>
            <span className={`shrink-0 text-right font-medium tabular-nums whitespace-nowrap ${value < 0 ? "text-destructive" : ""}`}>{inr(value)}</span>
          </div>
        ))}
      </div>
      <div className={`mt-3 pt-3 border-t flex justify-between items-center gap-3 text-sm font-semibold ${
        tone === "success" ? "text-green-600" : tone === "warn" ? "text-amber-600" : "text-primary"
      }`}>
        <span className="min-w-0 break-words">Total {title}</span>
        <span className="shrink-0 text-right tabular-nums whitespace-nowrap">{inr(total)}</span>
      </div>
    </CardContent>
  </Card>
);

export const BalanceSheet = ({ storeId }: { storeId: string }) => {
  const { data, loading, error, reload } = useAccountingLedger(storeId);
  const today = todayISO();
  const [asOf, setAsOf] = useState<string>(today);
  const [capital, setCapital] = useState<number>(0);
  const [capitalInput, setCapitalInput] = useState<string>("0");
  const [saved, setSaved] = useState(false);

  // Opening capital is kept on this device, per store.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CAPITAL_KEY(storeId));
      const val = raw ? Math.max(0, round2(Number(raw) || 0)) : 0;
      setCapital(val);
      setCapitalInput(String(val));
    } catch {
      setCapital(0);
      setCapitalInput("0");
    }
  }, [storeId]);

  const saveCapital = () => {
    const num = Math.max(0, round2(Number(capitalInput) || 0));
    setCapital(num);
    setCapitalInput(String(num));
    try {
      localStorage.setItem(CAPITAL_KEY(storeId), String(num));
    } catch {
      /* storage full or blocked: the value still applies for this session */
    }
    setSaved(true);
  };

  const report = useMemo(
    () => (data ? buildBalanceSheet(data, capital, asOf) : null),
    [data, capital, asOf],
  );

  const assetLines: Line[] = report ? [
    ["Cash & bank (opening capital + cash received - payments)", report.cash],
    ["Receivables from customer dues (khata)", report.receivables],
    ["Medicine stock at cost (current batches)", report.medicineStock],
    ["Stock items at cost", report.stockItems],
    ["GST input credit (on purchases and expenses)", report.gstInput],
  ] : [];
  const liabilityLines: Line[] = report ? [
    ["Vendor payables (unpaid purchases)", report.payables],
    ["Customer credit (wallet and unrefunded returns)", report.customerCredit],
    ["GST output payable (on bills, less returns)", report.gstOutput],
  ] : [];
  const equityLines: Line[] = report ? [
    ["Owner's capital", report.capital],
    ["Retained profit (all time to this date)", report.retained],
    ["Opening stock & stock adjustments", report.stockAdjustment],
  ] : [];

  const balanced = report ? Math.abs(report.difference) < 0.05 : true;

  const exportExcel = () => {
    if (!report) return;
    const block = (section: string, lines: Line[], totalLabel: string, total: number) => [
      ...lines.map(([item, amount]) => ({ Section: section, Item: item, Amount: round2(amount) })),
      { Section: section, Item: totalLabel, Amount: round2(total) },
    ];
    exportSheetsToExcel([
      {
        name: "Balance Sheet",
        data: [
          { Section: "As of", Item: dmy(asOf), Amount: "" },
          ...block("ASSETS", assetLines, "TOTAL ASSETS", report.assets),
          ...block("LIABILITIES", liabilityLines, "TOTAL LIABILITIES", report.liabilities),
          ...block("EQUITY", equityLines, "TOTAL EQUITY", report.equity),
          { Section: "CHECK", Item: "Assets - (Liabilities + Equity)", Amount: round2(report.difference) },
        ],
        cols: [{ wch: 14 }, { wch: 52 }, { wch: 16 }],
      },
    ], `balance-sheet-${asOf}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">Balance Sheet</h2>
          <p className="mt-1 text-sm text-muted-foreground break-words">
            Assets, liabilities and equity as of {dmy(asOf)}, from this device&apos;s books.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-end min-w-0">
          <div className="col-span-2 md:col-auto min-w-0">
            <DatePresetDropdown
              options={[{ key: "today", label: "Today" }]}
              activeKey={asOf === today ? "today" : "custom"}
              triggerLabel={`As of ${dmy(asOf)}`}
              onSelect={() => setAsOf(todayISO())}
              custom={{
                mode: "single",
                from: parseDay(asOf),
                onApply: (d) => setAsOf(ymd(d)),
              }}
              className="sm:w-72"
            />
          </div>
          <div className="min-w-0 flex flex-col gap-1">
            <Label htmlFor="opening-capital" className="text-xs">Opening capital (₹)</Label>
            <Input
              id="opening-capital"
              type="number"
              min={0}
              value={capitalInput}
              onChange={(e) => { setCapitalInput(e.target.value); setSaved(false); }}
              className="w-full md:w-40 text-base"
            />
          </div>
          <Button variant="outline" size="sm" className="h-11 sm:h-9" onClick={saveCapital}>
            {saved ? "Saved" : "Save capital"}
          </Button>
          <Button variant="outline" size="sm" className="h-11 sm:h-9" onClick={reload} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button variant="default" size="sm" className="h-11 sm:h-9" onClick={exportExcel} disabled={loading || !report}>
            <Download className="w-4 h-4 mr-1" /> Export Excel
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive break-words">
          Could not read the local books: {error}
        </div>
      )}

      {report && report.cash < 0 && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="p-3 flex items-start gap-2 text-sm text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-words">
              Cash is negative ({inr(report.cash)}): payments are higher than recorded receipts. Enter your opening capital above if the business started with cash.
            </span>
          </CardContent>
        </Card>
      )}

      {loading && !report ? (
        <div className="py-12 text-center text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin inline mr-1" /> Loading...</div>
      ) : report && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Section title="Assets" total={report.assets} lines={assetLines} tone="success" />
          <Section title="Liabilities" total={report.liabilities} lines={liabilityLines} tone="warn" />
          <Section title="Equity" total={report.equity} lines={equityLines} tone="info" />
        </div>
      )}

      {report && (
        <Card>
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0 break-words text-sm text-muted-foreground flex items-center gap-2 flex-wrap">
              <span>Assets {inr(report.assets)} = Liabilities {inr(report.liabilities)} + Equity {inr(report.equity)}</span>
              {balanced ? (
                <span className="inline-flex items-center gap-1 text-green-600 font-medium">
                  <CheckCircle2 className="w-4 h-4" /> Books balanced
                </span>
              ) : (
                <span className="text-amber-600 font-medium">Difference {inr(report.difference)}</span>
              )}
            </div>
            <div className="min-w-0 break-words text-xs text-muted-foreground">
              Stock on hand is valued at purchase cost. &quot;Opening stock &amp; stock adjustments&quot; is the gap between stock on hand and purchases less medicines sold.
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
