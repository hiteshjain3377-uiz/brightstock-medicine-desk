import { useEffect, useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MEDICINE_UNITS, TAX_MODES, type TaxMode } from "@/lib/medicine-inventory";
import { BASE_UNITS } from "@/lib/medicine-packaging";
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
/** Base units first (the purchase unit normally matches the base unit), then older purchase-unit values so saved medicines still show. */
const PURCHASE_UNIT_OPTIONS = [
  ...BASE_UNITS.map(unit => ({ value: unit as string, label: unit as string })),
  ...MEDICINE_UNITS.filter(unit => !(BASE_UNITS as readonly string[]).includes(unit.value)).map(unit => ({ value: unit.value as string, label: unit.label as string })),
];

export function MedicineStockFields({ value, editing = false, onChange }: Props) {
  const fieldId = useId();
  // Purchase unit follows the base unit: filled in when none is saved yet (e.g. edit mode).
  useEffect(() => {
    if (value.base_unit && !value.purchase_unit) onChange({ purchase_unit: value.base_unit });
  }, [value.base_unit, value.purchase_unit]);
  // Changing the base unit also sets the purchase unit to the same value.
  const handlePackagingChange = (patch: Partial<MedicineStockValue>) => onChange(patch.base_unit ? { ...patch, purchase_unit: patch.base_unit } : patch);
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
      onChange={handlePackagingChange}
      priceInput={<Input type="number" min="0" step="any" value={value.price} onChange={e => onChange({ price: e.target.value })} placeholder="Price" aria-label="MRP" />}
    />
    <div className="col-span-full grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-border bg-muted/30 p-3">
      <p className="col-span-full text-sm font-semibold">Purchase &amp; tax</p>
      <div className="space-y-1.5">
        <Label className="text-xs">Purchase Unit</Label>
        <Select value={value.purchase_unit} onValueChange={v => onChange({ purchase_unit: v })}>
          <SelectTrigger aria-label="Purchase unit" className="text-base"><SelectValue placeholder="Unit" /></SelectTrigger>
          <SelectContent>{PURCHASE_UNIT_OPTIONS.map(u => <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>)}</SelectContent>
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