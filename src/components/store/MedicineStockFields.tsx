import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MEDICINE_UNITS, TAX_MODES, type TaxMode } from "@/lib/medicine-inventory";
import { type MedicineBatch } from "@/lib/medicine-batches";
import { MedicinePackOptionsFields, type PackOptionDraft } from "./MedicinePackOptionsFields";
import { MedicinePackagingFields, type PackagingFormValue } from "./MedicinePackagingFields";

export interface MedicineStockValue extends PackagingFormValue {
  price: string;
  stock: string;
  purchase_unit: string;
  batches: MedicineBatch[];
  pack_options: PackOptionDraft[];
  cost_price: string;
  tax_mode: string;
}

interface Props {
  value: MedicineStockValue;
  editing?: boolean;
  onChange: (patch: Partial<MedicineStockValue>) => void;
}

/** Identical controls for every medicine draft; batches and packing never inherit another draft's data. */
export function MedicineStockFields({ value, editing = false, onChange }: Props) {
  const fieldId = useId();
  return <>
    {value.base_unit && <MedicinePackOptionsFields
      options={value.pack_options}
      baseUnit={value.base_unit}
      packUnit={value.pack_unit}
      onChange={pack_options => onChange({ pack_options })}
    />}
    <MedicinePackagingFields
      value={value}
      price={value.price}
      editing={editing}
      onChange={onChange}
      priceInput={<Input type="number" min="0" step="any" value={value.price} onChange={e => onChange({ price: e.target.value })} placeholder="Price" aria-label="MRP" />}
    />
    <div className="col-span-full grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-border bg-muted/30 p-3">
      <p className="col-span-full text-sm font-semibold">Purchase &amp; tax</p>
      <div className="space-y-1.5">
        <Label className="text-xs">Purchase Unit</Label>
        <Select value={value.purchase_unit} onValueChange={v => onChange({ purchase_unit: v })}>
          <SelectTrigger aria-label="Purchase unit" className="text-base"><SelectValue placeholder="Unit" /></SelectTrigger>
          <SelectContent>{MEDICINE_UNITS.map(u => <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${fieldId}-cost`} className="text-xs">Cost (₹)</Label>
        <Input id={`${fieldId}-cost`} type="number" min="0" step="0.01" value={value.cost_price} onChange={e => onChange({ cost_price: e.target.value })} placeholder="Price" className="text-base" />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Tax Mode</Label>
        <Select value={value.tax_mode} onValueChange={v => onChange({ tax_mode: v as TaxMode })}>
          <SelectTrigger aria-label="Tax mode" className="text-base"><SelectValue /></SelectTrigger>
          <SelectContent>{TAX_MODES.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </div>
  </>;
}