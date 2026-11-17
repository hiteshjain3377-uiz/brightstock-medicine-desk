import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { unitLabel } from "@/lib/medicine-packaging";

export interface PackOptionDraft { units: string; price: string; label: string }

interface Props { options: PackOptionDraft[]; baseUnit: string; packUnit: string; onChange: (next: PackOptionDraft[]) => void }

/** Extra pack sizes (e.g. Strip of 15) that sell from the same loose-unit stock. */
export function MedicinePackOptionsFields({ options, baseUnit, packUnit, onChange }: Props) {
  const upd = (i: number, patch: Partial<PackOptionDraft>) => onChange(options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const base = baseUnit || "Unit";
  return (
    <div className="col-span-full space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium">Other pack sizes</p>
          <p className="text-[11px] text-muted-foreground">e.g. {packUnit || "Strip"} of 15 — sold from the same {unitLabel(base, 2).toLowerCase()} stock.</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => onChange([...options, { units: "", price: "", label: "" }])}><Plus className="h-4 w-4 mr-1" /> Add size</Button>
      </div>
      {options.map((o, i) => (
        <div key={i} className="grid grid-cols-2 sm:grid-cols-[6rem_6rem_minmax(0,1fr)_auto] gap-2 items-center">
          <Input type="number" min="2" step="1" value={o.units} onChange={e => upd(i, { units: e.target.value.replace(/[^\d]/g, "") })} placeholder={unitLabel(base, 2)} aria-label={`${unitLabel(base, 2)} in pack size ${i + 1}`} />
          <Input type="number" min="0" step="any" value={o.price} onChange={e => upd(i, { price: e.target.value })} placeholder="MRP ₹" aria-label={`MRP for pack size ${i + 1}`} />
          <Input value={o.label} onChange={e => upd(i, { label: e.target.value })} placeholder={o.units ? `${packUnit || "Pack"} of ${o.units}` : "Name (optional)"} aria-label={`Name for pack size ${i + 1}`} />
          <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`Remove pack size ${i + 1}`} onClick={() => onChange(options.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        </div>
      ))}
    </div>
  );
}
