import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VENDOR_TYPES, type PurchaseForm } from "@/lib/medicine-inventory";

/** Vendor & Receipt subsection of Add Medicine. */
export function MedicineVendorFields({ value, onChange }: { value: PurchaseForm; onChange: (patch: Partial<PurchaseForm>) => void }) {
  return <div className="col-span-full grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div className="space-y-1.5 sm:col-span-2">
      <Label htmlFor="vendor-name" className="text-xs">Vendor</Label>
      <Input id="vendor-name" className="text-base" value={value.vendor_name} onChange={e => onChange({ vendor_name: e.target.value })} placeholder="Vendor name" maxLength={120} />
    </div>
    <div className="space-y-1.5">
      <Label className="text-xs">Vendor Type</Label>
      <Select value={value.vendor_type || "none"} onValueChange={v => onChange({ vendor_type: v === "none" ? "" : v })}>
        <SelectTrigger aria-label="Vendor type" className="text-base"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Select type</SelectItem>
          {VENDOR_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
    <div className="space-y-1.5">
      <Label htmlFor="receipt-number" className="text-xs">Receipt Number</Label>
      <Input id="receipt-number" className="text-base" value={value.receipt_number} onChange={e => onChange({ receipt_number: e.target.value })} placeholder="e.g. RCPT-1001" maxLength={60} />
    </div>
    <div className="space-y-1.5">
      <Label htmlFor="receipt-date" className="text-xs">Receipt Date</Label>
      <Input id="receipt-date" type="date" className="text-base" value={value.receipt_date} onChange={e => onChange({ receipt_date: e.target.value })} />
    </div>
  </div>;
}
