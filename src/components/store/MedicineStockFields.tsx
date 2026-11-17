import { Input } from "@/components/ui/input";
import { batchTotal, type MedicineBatch } from "@/lib/medicine-batches";
import { MedicineBatchesFields } from "./MedicineBatchesFields";
import { MedicinePackOptionsFields, type PackOptionDraft } from "./MedicinePackOptionsFields";
import { MedicinePackagingFields, type PackagingFormValue } from "./MedicinePackagingFields";

export interface MedicineStockValue extends PackagingFormValue {
  price: string;
  stock: string;
  purchase_unit: string;
  batches: MedicineBatch[];
  pack_options: PackOptionDraft[];
}

interface Props {
  value: MedicineStockValue;
  editing?: boolean;
  onChange: (patch: Partial<MedicineStockValue>) => void;
}

/** Identical controls for every medicine draft; batches and packing never inherit another draft's data. */
export function MedicineStockFields({ value, editing = false, onChange }: Props) {
  return <>
    {editing && value.batches.length > 1 && <MedicineBatchesFields
      batches={value.batches}
      baseUnit={value.base_unit || value.purchase_unit || "Unit"}
      onChange={batches => {
        const total = String(batchTotal(batches));
        onChange({ batches, ...(batches.length ? { stock: total, stock_qty: total, stock_mode: "loose" } : {}) });
      }}
    />}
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
  </>;
}