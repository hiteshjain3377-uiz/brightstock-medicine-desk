import { useId } from "react";
import { Banknote, Smartphone, CreditCard } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SPLIT_METHODS, splitMethodLabel, validateSplitPayment, type SplitDraft } from "@/lib/split-payment";

export function SplitPaymentFields({ total, value, onChange, currencySymbol = "₹", disabled = false }: { total: number; value: SplitDraft; onChange: (draft: SplitDraft) => void; currencySymbol?: string; disabled?: boolean }) {
  const id = useId();
  const icons = { cash: Banknote, upi: Smartphone, card: CreditCard };
  const sum = Math.round(SPLIT_METHODS.reduce((a, m) => a + (Number(value[m]) || 0), 0) * 100) / 100;
  let error = "";
  try { validateSplitPayment(total, value); } catch (e) { error = e instanceof Error ? e.message : "Invalid payment amounts."; }
  return <div className="space-y-3 min-w-0 rounded-lg border bg-muted/30 p-3">
    <div className="flex justify-between gap-2 text-sm font-medium"><span>Payable</span><span className="tabular-nums">{currencySymbol}{total.toFixed(2)}</span></div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      {SPLIT_METHODS.map(method => {
        const Icon = icons[method];
        return <div key={method} className="min-w-0 space-y-1">
          <Label htmlFor={`${id}-${method}`} className="flex items-center gap-1.5"><Icon className="h-4 w-4" />{splitMethodLabel(method)}</Label>
          <Input id={`${id}-${method}`} aria-label={`${splitMethodLabel(method)} amount`} inputMode="decimal" className="text-base" value={value[method]} disabled={disabled} placeholder="0.00" onChange={e => onChange({ ...value, [method]: e.target.value.replace(/[^0-9.]/g, "") })} />
        </div>;
      })}
    </div>
    <div className="flex justify-between gap-2 text-sm"><span>Allocated</span><span className="tabular-nums">{currencySymbol}{sum.toFixed(2)}</span></div>
    <div className="flex justify-between gap-2 text-sm"><span>{sum > total ? "Overpaid" : "Remaining"}</span><span className="tabular-nums">{currencySymbol}{Math.abs(total - sum).toFixed(2)}</span></div>
    {error && <p role="status" className="text-xs text-destructive">{error}</p>}
  </div>;
}
