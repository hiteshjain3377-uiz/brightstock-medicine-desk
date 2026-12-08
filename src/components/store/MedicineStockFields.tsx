import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MEDICINE_UNITS, TAX_MODES, type TaxMode } from "@/lib/medicine-inventory";
import { type MedicineBatch } from "@/lib/medicine-batches";
import { basePriceFromPack } from "@/lib/medicine-packaging";
import { fmtMoney } from "@/lib/money";
import { MedicinePackOptionsFields, type PackOptionDraft } from "./MedicinePackOptionsFields";
import { MedicinePackagingFields, formToPackaging, type PackagingFormValue } from "./MedicinePackagingFields";

export interface MedicineStockValue extends PackagingFormValue {
  price: string;
  stock: string;
  purchase_unit: string;
  batches: MedicineBatch[];
  pack_options: PackOptionDraft[];
  cost_price: string;
  tax_mode: string;
  gst_rate?: string;
}

interface Props {
  value: MedicineStockValue;
  editing?: boolean;
  /** Extra items can inherit the GST % of the first item. */
  isExtra?: boolean;
  onChange: (patch: Partial<MedicineStockValue>) => void;
}

const GST_RATES = ["5", "12", "18", "28"];
const STORE_TAX = "store";
const NO_TAX = "none";

/** Identical controls for every medicine draft; batches and packing never inherit another draft's data. */
export function MedicineStockFields({ value, editing = false, isExtra = false, onChange }: Props) {
  const fieldId = useId();
  const rate = value.gst_rate ?? "";
  const taxChoice = rate === "" ? STORE_TAX : Number(rate) === 0 ? NO_TAX : rate;
  const rateOptions = rate === "" || Number(rate) === 0 || GST_RATES.includes(rate) ? GST_RATES : [...GST_RATES, rate];
  const pricing = formToPackaging(value);
  // Medicines that come in packs have their price per pack unit; otherwise the price is per base unit.
  const isPacked = pricing.units_per_pack > 1 && value.pack_unit !== value.base_unit;
  const priceUnit = isPacked ? (value.pack_unit || "Pack") : (value.base_unit || "Unit");
  const baseUnitName = value.base_unit || "Unit";
  const perBaseHint = (raw: string) => raw === "" || !Number.isFinite(Number(raw)) || !isPacked ? null : fmtMoney(basePriceFromPack(Number(raw), pricing.units_per_pack));
  const mrpPerBase = perBaseHint(value.price);
  const costPerBase = perBaseHint(value.cost_price);
  // Choosing a base unit also sets the purchase unit to the same value (the user can still change it).
  const handlePackagingChange = (patch: Partial<PackagingFormValue> & { purchase_unit?: string }) =>
    onChange(patch.base_unit !== undefined && patch.base_unit ? { ...patch, purchase_unit: patch.base_unit } : patch);
  const purchaseValue = value.purchase_unit || value.base_unit || "";
  const purchaseOptions = [
    ...MEDICINE_UNITS.map(u => ({ value: u.value as string, label: u.label as string })),
    ...(value.base_unit && !MEDICINE_UNITS.some(u => u.value === value.base_unit) ? [{ value: value.base_unit, label: value.base_unit }] : []),
  ];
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
    />
    <div className="col-span-full grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg border border-border bg-muted/30 p-3">
      <p className="col-span-full text-sm font-semibold">Pricing &amp; tax</p>
      <div className="space-y-1.5">
        <Label htmlFor={`${fieldId}-cost`} className="text-xs">Cost per {priceUnit} (₹)</Label>
        <Input id={`${fieldId}-cost`} type="number" min="0" step="0.01" value={value.cost_price} onChange={e => onChange({ cost_price: e.target.value })} placeholder={`Cost per ${priceUnit}`} aria-label={`Cost per ${priceUnit}`} className="text-base" />
        <p className="text-[11px] text-muted-foreground">{costPerBase ? `${costPerBase} per ${baseUnitName}` : `Per ${priceUnit}`}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${fieldId}-selling`} className="text-xs">MRP per {priceUnit} (₹) *</Label>
        <Input id={`${fieldId}-selling`} type="number" min="0" step="0.01" value={value.price} onChange={e => onChange({ price: e.target.value })} placeholder={`MRP per ${priceUnit}`} aria-label={`MRP per ${priceUnit}`} className="text-base" />
        <p className="text-[11px] text-muted-foreground">{mrpPerBase ? `${mrpPerBase} per ${baseUnitName}` : `Per ${priceUnit}`}</p>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Purchase Unit</Label>
        <Select value={purchaseValue} onValueChange={v => onChange({ purchase_unit: v })}>
          <SelectTrigger aria-label="Purchase unit" className="text-base"><SelectValue placeholder="Unit" /></SelectTrigger>
          <SelectContent>{purchaseOptions.map(u => <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Tax Mode</Label>
        <Select value={value.tax_mode} onValueChange={v => onChange({ tax_mode: v as TaxMode })}>
          <SelectTrigger aria-label="Tax mode" className="text-base"><SelectValue /></SelectTrigger>
          <SelectContent>{TAX_MODES.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">GST %</Label>
        <Select value={taxChoice} onValueChange={v => onChange({ gst_rate: v === STORE_TAX ? "" : v === NO_TAX ? "0" : v })}>
          <SelectTrigger aria-label="GST percent" className="text-base"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={STORE_TAX}>{isExtra ? "Same as first item" : "Store default"}</SelectItem>
            <SelectItem value={NO_TAX}>No GST</SelectItem>
            {rateOptions.map(r => <SelectItem key={r} value={r}>{r}%</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  </>;
}
