import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { emptyBatch, batchTotal, BATCH_EXPIRY_ALERT_DAYS, type MedicineBatch } from "@/lib/medicine-batches";
import { daysUntilExpiry, expiryLabel } from "@/lib/inventory-expiry";
import { unitLabel } from "@/lib/medicine-packaging";

interface Props { batches: MedicineBatch[]; baseUnit: string; onChange: (next: MedicineBatch[]) => void }

/** Per-batch number, expiry and quantity (in the smallest unit). Stock becomes the batch total. */
export function MedicineBatchesFields({ batches, baseUnit, onChange }: Props) {
  const unit = baseUnit || "Unit";
  const upd = (id: string, patch: Partial<MedicineBatch>) => onChange(batches.map(b => (b.id === id ? { ...b, ...patch } : b)));
  const total = batchTotal(batches);
  return (
    <div className="col-span-full space-y-2 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Batches &amp; expiry</p>
          <p className="text-[11px] text-muted-foreground">Optional. Add each batch separately; stock becomes the batch total and billing uses the earliest expiry first.</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => onChange([...batches, emptyBatch()])}><Plus className="h-4 w-4 mr-1" /> Add batch</Button>
      </div>
      {batches.map((b, i) => {
        const d = daysUntilExpiry(b.expiry_date);
        return (
          <div key={b.id} className="grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_6rem_auto] gap-2 items-center">
            <Input required value={b.batch_number} onChange={e => upd(b.id, { batch_number: e.target.value })} placeholder="Batch no. *" aria-label={`Batch number ${i + 1}`} />
            <Input required type="date" value={b.expiry_date ?? ""} onChange={e => upd(b.id, { expiry_date: e.target.value || null })} aria-label={`Batch expiry ${i + 1}`} />
            <Input type="number" min="0" step="1" value={b.qty || ""} onChange={e => upd(b.id, { qty: Math.floor(Number(e.target.value.replace(/[^\d]/g, "")) || 0) })} placeholder={unitLabel(unit, 2)} aria-label={`Batch quantity ${i + 1} in ${unitLabel(unit, 2)}`} />
            <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`Remove batch ${i + 1}`} onClick={() => onChange(batches.filter(x => x.id !== b.id))}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            {d !== null && d <= BATCH_EXPIRY_ALERT_DAYS && (
              <Badge variant={d < 0 ? "destructive" : "outline"} className="col-span-full w-fit text-[10px]">{expiryLabel(b.expiry_date)}</Badge>
            )}
          </div>
        );
      })}
      {batches.length > 0 && <p className="text-xs text-muted-foreground" aria-live="polite">Total: {total} {unitLabel(unit, total)}</p>}
    </div>
  );
}
