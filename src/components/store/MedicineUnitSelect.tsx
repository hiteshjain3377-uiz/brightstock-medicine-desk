import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MEDICINE_UNITS } from "@/lib/medicine-inventory";
import { purchaseUnitLabel } from "@/lib/purchase-units";

export function MedicineUnitSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const current = MEDICINE_UNITS.find(unit => unit.value === value);
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="Unit"><SelectValue placeholder="Unit">{current?.label || purchaseUnitLabel(value) || undefined}</SelectValue></SelectTrigger>
      <SelectContent>
        {MEDICINE_UNITS.map(unit => <SelectItem key={unit.value} value={unit.value}>{unit.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}