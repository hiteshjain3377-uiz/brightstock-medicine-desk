import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inr, type ItcReversalInput, type ItcReversalReport } from "@/lib/local-accounting";

export function ItcReversalPanel({ input, report, onChange, locked }: {
  input: ItcReversalInput;
  report: ItcReversalReport;
  onChange: (next: ItcReversalInput) => void;
  locked: boolean;
}) {
  const rows: { label: string; value: string; note?: string; strong?: boolean }[] = [
    { label: "Eligible ITC (GSTR-3B 4)", value: inr(report.eligibleItc) },
    { label: "Total turnover (taxable + exempt)", value: inr(report.taxableTurnover) },
    { label: "Exempt / nil-rated turnover", value: inr(report.exemptTurnover), note: `${report.exemptPct.toFixed(2)}% of turnover` },
    { label: "Common ITC (rule 42 base)", value: inr(report.commonItc) },
    {
      label: "Rule 42 reversal",
      value: inr(report.rule42),
      note: report.thresholdApplies ? "Not required: exempt turnover is 5% or less" : "Common ITC x exempt / total turnover",
    },
    { label: "Rule 43 reversal this month", value: inr(report.rule43Monthly), note: "Capital goods ITC x exempt share / 60" },
    { label: "Total ITC to reverse", value: inr(report.totalReversal), strong: true },
    { label: "ITC after reversal", value: inr(report.itcAfterReversal), strong: true },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">ITC reversal (rules 42 and 43)</h3>
            <p className="mt-1 text-xs text-muted-foreground break-words">
              Medicines sold nil-rated or exempt cannot carry input credit on the goods used for them. The reversal is worked out on this period's turnover.
              Confirm the inputs with your CA.
            </p>
          </div>
          {locked && (
            <div className="rounded-md border border-border bg-muted/40 p-3 text-sm break-words">
              This month is filed and locked. The figures below are read-only.
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs">ITC used only for taxable sales (%)</Label>
              <Input
                type="number" min="0" max="100" step="0.01" className="text-base" disabled={locked}
                value={input.exclusiveTaxablePct}
                onChange={(e) => onChange({ ...input, exclusiveTaxablePct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
              />
              <p className="text-[11px] text-muted-foreground break-words">Leave at 0 if all purchases are common to taxable and nil-rated medicines.</p>
            </div>
            <div className="space-y-1.5 min-w-0">
              <Label className="text-xs">Capital goods ITC in this period (rule 43)</Label>
              <Input
                type="number" min="0" step="0.01" className="text-base" disabled={locked}
                value={input.capitalItc}
                onChange={(e) => onChange({ ...input, capitalItc: Math.max(0, Number(e.target.value) || 0) })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full min-w-[520px] text-sm">
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.label} className={r.strong ? "font-semibold bg-muted/30" : ""}>
                    <td className="px-3 py-2">
                      <div>{r.label}</div>
                      {r.note && <div className="text-[11px] font-normal text-muted-foreground">{r.note}</div>}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{r.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
