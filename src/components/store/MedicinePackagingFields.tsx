import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BASE_UNITS, PACK_UNITS, CONTENT_UNITS, packagingPreview, toBaseUnits, unitLabel, type Packaging, type StockEntryMode } from "@/lib/medicine-packaging";

export interface PackagingFormValue {
  base_unit: string; pack_unit: string; units_per_pack: string; packs_per_box: string;
  content_size_value: string; content_size_unit: string; allow_loose_sale: boolean;
  stock_mode: StockEntryMode; stock_qty: string;
  minimum_stock?: string; minimum_stock_unit?: StockEntryMode;
}

export function formToPackaging(f: PackagingFormValue): Packaging {
  const per = Math.floor(Number(f.units_per_pack));
  return {
    base_unit: f.base_unit || "Piece", pack_unit: f.pack_unit || "Box",
    units_per_pack: Number.isFinite(per) && per >= 1 ? per : 1,
    packs_per_box: f.packs_per_box && Number(f.packs_per_box) >= 1 ? Math.floor(Number(f.packs_per_box)) : null,
    content_size_value: f.content_size_value === "" ? null : Number(f.content_size_value),
    content_size_unit: f.content_size_unit || null,
    allow_loose_sale: f.allow_loose_sale,
  };
}

export const packagingBaseUnits = (f: PackagingFormValue) => toBaseUnits(Number(f.stock_qty), f.stock_mode, formToPackaging(f));

interface Props {
  value: PackagingFormValue;
  price: string;
  priceInput?: React.ReactNode;
  editing: boolean;
  onChange: (patch: Partial<PackagingFormValue>) => void;
}

export function MedicinePackagingFields({ value, price, priceInput, editing, onChange }: Props) {
  const fieldId = useId();
  const p = formToPackaging(value);
  const samePack = value.base_unit && value.base_unit === value.pack_unit;
  const showBox = ["Strip", "Packet"].includes(value.pack_unit);
  const base = value.base_unit || "Unit";
  const pack = value.pack_unit || "Pack";
  const base_units = packagingBaseUnits(value);
  const priceNum = price === "" ? null : Number(price);
  return (
    <div className="col-span-full grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-border bg-muted/30 p-3">
      <p className="col-span-full text-sm font-semibold">Packing &amp; stock</p>
      <div className="space-y-1.5">
        <Label className="text-xs">Base Unit</Label>
        <Select value={value.base_unit} onValueChange={v => onChange({ base_unit: v })}>
          <SelectTrigger aria-label="Base unit"><SelectValue placeholder="Smallest unit" /></SelectTrigger>
          <SelectContent>{BASE_UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Pack Unit</Label>
        <Select value={value.pack_unit} onValueChange={v => onChange({ pack_unit: v, ...(v === value.base_unit ? { units_per_pack: "1" } : {}) })}>
          <SelectTrigger aria-label="Pack unit"><SelectValue placeholder="Pack" /></SelectTrigger>
          <SelectContent>{PACK_UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {!samePack && <div className="space-y-1.5">
        <Label htmlFor={`${fieldId}-units-per-pack`} className="text-xs">{unitLabel(base, 2)} per {pack} *</Label>
        <Input id={`${fieldId}-units-per-pack`} type="number" min="1" step="1" value={value.units_per_pack} onChange={e => onChange({ units_per_pack: e.target.value.replace(/[^\d]/g, "") })} placeholder="e.g. 10" />
      </div>}
      {showBox && <div className="space-y-1.5">
        <Label htmlFor={`${fieldId}-packs-per-box`} className="text-xs">{unitLabel(pack, 2)} per Box (optional)</Label>
        <Input id={`${fieldId}-packs-per-box`} type="number" min="1" step="1" value={value.packs_per_box} onChange={e => onChange({ packs_per_box: e.target.value.replace(/[^\d]/g, "") })} placeholder="e.g. 10" />
      </div>}
      <div className="space-y-1.5">
        <Label className="text-xs">Content Size (optional)</Label>
        <div className="flex gap-2">
          <Input type="number" min="0" step="any" value={value.content_size_value} onChange={e => onChange({ content_size_value: e.target.value })} placeholder="e.g. 100" aria-label="Content size" />
          <Select value={value.content_size_unit || "ml"} onValueChange={v => onChange({ content_size_unit: v })}>
            <SelectTrigger className="w-24" aria-label="Content size unit"><SelectValue /></SelectTrigger>
            <SelectContent>{CONTENT_UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-1">
        <label className="flex items-center gap-2 text-sm font-medium pt-5">
          <Switch checked={value.allow_loose_sale} onCheckedChange={c => onChange({ allow_loose_sale: c })} aria-label="Allow loose sale" /> Allow loose sale
        </label>
        <p className="text-[11px] text-muted-foreground">Lets you sell part of a pack, e.g. 4 tablets from a strip.</p>
        {value.allow_loose_sale && p.units_per_pack <= 1 && <p className="text-[11px] text-amber-700">Loose selling has no effect when there is only 1 {base} per {pack}.</p>}
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">{editing ? "Stock as" : "Add stock as"} *</Label>
        <div className="flex gap-2">
          <Select value={value.stock_mode} onValueChange={v => onChange({ stock_mode: v as StockEntryMode })}>
            <SelectTrigger className="w-40" aria-label="Add stock as"><SelectValue /></SelectTrigger>
            <SelectContent>
              {showBox && p.packs_per_box && <SelectItem value="box">Boxes</SelectItem>}
              {!samePack && p.units_per_pack > 1 && <SelectItem value="pack">{unitLabel(pack, 2)}</SelectItem>}
              <SelectItem value="loose">{unitLabel(base, 2)}</SelectItem>
            </SelectContent>
          </Select>
          <Input type="number" min="0" step="1" value={value.stock_qty} onChange={e => onChange({ stock_qty: e.target.value.replace(/[^\d]/g, "") })} placeholder="Qty" aria-label="Stock quantity" />
        </div>
      </div>
      {priceInput && <div className="space-y-1.5">
        <Label className="text-xs">MRP per {p.units_per_pack > 1 ? pack : base} (₹) *</Label>
        {priceInput}
      </div>}
      <div className="space-y-1.5">
        <Label htmlFor={`${fieldId}-minimum`} className="text-xs">Minimum stock (optional)</Label>
        <Input id={`${fieldId}-minimum`} aria-label="Minimum stock" type="number" min="0" step="1" value={value.minimum_stock ?? ""} onChange={e => onChange({ minimum_stock: e.target.value })} placeholder="Use default threshold" />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Minimum stock unit</Label>
        <Select value={value.minimum_stock_unit ?? "pack"} onValueChange={v => onChange({ minimum_stock_unit: v as StockEntryMode })}>
          <SelectTrigger aria-label="Minimum stock unit"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="loose">{unitLabel(base, 2)}</SelectItem>
            <SelectItem value="pack">{unitLabel(pack, 2)} ({p.units_per_pack} {unitLabel(base, p.units_per_pack)})</SelectItem>
            {p.packs_per_box && <SelectItem value="box">Boxes ({p.packs_per_box} {unitLabel(pack, p.packs_per_box)})</SelectItem>}
          </SelectContent>
        </Select>
      </div>
      <div className="col-span-full rounded-md bg-primary/10 px-3 py-2 text-sm text-foreground" aria-live="polite">
        {packagingPreview(base_units, priceNum, p)}
      </div>
    </div>
  );
}
