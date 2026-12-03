import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { QuickVendorDialog } from "@/components/local/QuickVendorDialog";
import { VENDOR_TYPES, type PurchaseForm } from "@/lib/medicine-inventory";

/** Vendor & Receipt subsection of Add Medicine. "Add vendor" opens a popup on top of the form and selects the new vendor. */
export function MedicineVendorFields({
  storeId,
  value,
  onChange,
}: {
  storeId: string;
  value: PurchaseForm;
  onChange: (patch: Partial<PurchaseForm>) => void;
}) {
  const [vendorDialogOpen, setVendorDialogOpen] = useState(false);

  return <div className="col-span-full grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div className="space-y-1.5 sm:col-span-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="vendor-name" className="text-xs">Vendor</Label>
        <Button type="button" variant="ghost" size="sm" className="h-auto px-2 py-1 text-primary" onClick={() => setVendorDialogOpen(true)}>
          <Plus className="mr-1 h-3.5 w-3.5" />
          Add vendor
        </Button>
      </div>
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
    <QuickVendorDialog
      storeId={storeId}
      open={vendorDialogOpen}
      onOpenChange={setVendorDialogOpen}
      defaultType="inventory"
      onSaved={(v) => onChange({ vendor_name: v.name })}
    />
  </div>;
}
