import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, Lock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { todayISO } from "@/lib/local-expenses";
import { round2 } from "@/lib/money";
import { dmy, filingForDate, inr, markPeriodFiled, monthLabelOf, monthOfISO, type GstReport, type ItcReversalReport, type LedgerData } from "@/lib/local-accounting";
import type { Period } from "@/components/accountancy/AccountingPeriodFilter";

/** True when the period is one whole calendar month (e.g. "This month"). */
export function isFullMonth(p: Period): boolean {
  const [y, m] = p.from.split("-").map(Number);
  if (!y || !m) return false;
  const last = new Date(y, m, 0).getDate();
  return p.from.endsWith("-01") && p.to === `${p.from.slice(0, 7)}-${String(last).padStart(2, "0")}`;
}

export function FilingHistoryPanel({ storeId, data, g, itc, period, reload }: {
  storeId: string;
  data: LedgerData;
  g: GstReport;
  itc: ItcReversalReport;
  period: Period;
  reload: () => void;
}) {
  const { toast } = useToast();
  const month = monthOfISO(period.from);
  const filed = filingForDate(data.filings, period.from);
  const full = isFullMonth(period);
  const [arn, setArn] = useState("");
  const [filedOn, setFiledOn] = useState(todayISO());
  const [busy, setBusy] = useState(false);

  const netPayable = round2(Math.max(0, g.outTax - itc.itcAfterReversal));
  const itcCarried = round2(Math.max(0, itc.itcAfterReversal - g.outTax));

  const history = useMemo(() => [...data.filings].sort((a, b) => b.id.localeCompare(a.id)), [data.filings]);

  const markFiled = async () => {
    if (!window.confirm(`Mark GST for ${monthLabelOf(month)} as filed? The month will be locked: no entries can be added or changed in it.`)) return;
    setBusy(true);
    try {
      await markPeriodFiled(storeId, {
        id: month,
        period_from: period.from,
        period_to: period.to,
        filed_on: filedOn,
        arn: arn.trim(),
        output_tax: g.outTax,
        itc_available: g.inTax,
        itc_reversal: itc.totalReversal,
        itc_carried: itcCarried,
        net_payable: netPayable,
      });
      setArn("");
      toast({ title: `${monthLabelOf(month)} marked as filed and locked` });
      reload();
    } catch (e) {
      toast({ title: "Could not mark as filed", description: e instanceof Error ? e.message : undefined, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">Mark this month as filed</h3>
            <p className="mt-1 text-xs text-muted-foreground break-words">
              Records the GST figures you filed for the month and locks it. Entries dated in a locked month (debit notes, GSTR-2B imports and ITC inputs) can no longer be added or changed.
            </p>
          </div>
          {filed ? (
            <div className="flex items-center gap-2 text-sm">
              <Lock className="h-4 w-4 text-muted-foreground" />
              <span className="break-words">{monthLabelOf(filed.id)} was filed on {dmy(filed.filed_on)} and is locked.{filed.arn ? ` ARN: ${filed.arn}.` : ""}</span>
            </div>
          ) : !full ? (
            <div className="rounded-md border border-border bg-muted/40 p-3 text-sm break-words">
              Pick one whole month in the period filter (for example "This month") to file it.
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 min-w-0">
                  <Label className="text-xs">Filed on</Label>
                  <Input type="date" className="text-base" value={filedOn} onChange={(e) => setFiledOn(e.target.value)} />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <Label className="text-xs">ARN (acknowledgement number)</Label>
                  <Input className="text-base" maxLength={40} value={arn} onChange={(e) => setArn(e.target.value)} />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <Label className="text-xs">Net GST to pay</Label>
                  <div className="h-10 flex items-center text-sm font-medium tabular-nums">{inr(netPayable)}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground break-words">
                  Output GST {inr(g.outTax)}, ITC {inr(itc.itcAfterReversal)} after reversal
                  {itcCarried > 0 ? `, ITC of ${inr(itcCarried)} carried forward` : ""}.
                </p>
                <Button onClick={markFiled} disabled={busy}>
                  <CheckCircle2 className="h-4 w-4 mr-2" /> Mark as filed
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <h3 className="text-sm font-semibold mb-3">Filing history</h3>
          {history.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">No month has been marked as filed yet.</div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="bg-muted/50 text-xs text-muted-foreground">
                    <th className="px-3 py-2 text-left whitespace-nowrap">Month</th>
                    <th className="px-3 py-2 text-left whitespace-nowrap">Filed on</th>
                    <th className="px-3 py-2 text-left whitespace-nowrap">ARN</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">Output GST</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">ITC available</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">ITC reversed</th>
                    <th className="px-3 py-2 text-right whitespace-nowrap">Net GST paid</th>
                    <th className="px-3 py-2 text-left whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {history.map((f) => (
                    <tr key={f.id}>
                      <td className="px-3 py-2 whitespace-nowrap font-medium">{monthLabelOf(f.id)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{f.filed_on ? dmy(f.filed_on) : "-"}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{f.arn || "-"}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(f.output_tax)}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(f.itc_available)}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(f.itc_reversal)}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{inr(f.net_payable)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-muted-foreground"><Lock className="h-3.5 w-3.5" /> Filed, locked</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
