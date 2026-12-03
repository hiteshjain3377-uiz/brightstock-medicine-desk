import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PAYMENT_MODES, PAYMENT_STATUSES, medicinePurchaseTotals, type PurchaseForm } from "@/lib/medicine-inventory";

const money = (n: number) => `₹${n.toFixed(2)}`;

/** Payment subsection of Add Medicine: status, mode, reference and a live breakdown of the purchase. */
export function MedicinePaymentFields({ value, onChange }: { value: PurchaseForm; onChange: (patch: Partial<PurchaseForm>) => void }) {
  const totals = medicinePurchaseTotals(value);
  const status = PAYMENT_STATUSES.find(s => s.value === value.payment_status) ?? PAYMENT_STATUSES[0];
  const showAmountPaid = value.payment_status === "advance" || value.payment_status === "partial";
  const taxLabel = value.tax_mode === "inclusive" ? "inclusive" : "exclusive";
  return <div className="col-span-full space-y-5">
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment status</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {PAYMENT_STATUSES.map(s => <Button key={s.value} type="button" size="sm" variant={value.payment_status === s.value ? "default" : "outline"} aria-pressed={value.payment_status === s.value} className="h-auto min-h-9 whitespace-normal text-xs" onClick={() => onChange({ payment_status: s.value })}>{s.label}</Button>)}
      </div>
      <p className="text-[11px] text-muted-foreground">{status.hint}</p>
    </div>
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment mode</p>
      <div className="flex flex-wrap gap-2">
        {PAYMENT_MODES.map(m => <Button key={m.value} type="button" size="sm" variant={value.payment_mode === m.value ? "default" : "outline"} aria-pressed={value.payment_mode === m.value} className="h-auto min-h-9" onClick={() => onChange({ payment_mode: m.value })}>{m.label}</Button>)}
      </div>
    </div>
    {showAmountPaid && <div className="space-y-1.5">
      <Label htmlFor="payment-amount-paid" className="text-xs">Amount paid now (₹)</Label>
      <Input id="payment-amount-paid" type="number" min="0" step="0.01" className="text-base" value={value.amount_paid} onChange={e => onChange({ amount_paid: e.target.value })} placeholder="Price" />
    </div>}
    <div className="space-y-1.5">
      <Label htmlFor="payment-reference" className="text-xs">Reference / Txn No. (optional)</Label>
      <Input id="payment-reference" className="text-base" value={value.payment_reference} onChange={e => onChange({ payment_reference: e.target.value })} placeholder="UPI ref, NEFT UTR, card slip no." maxLength={120} />
    </div>
    <div className="space-y-1.5">
      <Label htmlFor="payment-notes" className="text-xs">Payment Notes (optional)</Label>
      <Textarea id="payment-notes" className="text-base" rows={2} value={value.payment_notes} onChange={e => onChange({ payment_notes: e.target.value })} placeholder="e.g. short delivery of 2 units, credit note pending" maxLength={500} />
    </div>
    <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm space-y-1">
      <p>{`Base amount: ${money(totals.base)}`}</p>
      <p>{`GST (${totals.taxPct}% ${taxLabel}): ${money(totals.gst)}`}</p>
      <p>{`Purchase total: ${money(totals.total)}`}</p>
      <p>{`Paid now: ${money(totals.paid)}`}</p>
      <p className="font-semibold">{`Balance due: ${money(totals.balance)}`}</p>
    </div>
  </div>;
}
