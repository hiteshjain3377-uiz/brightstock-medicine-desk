import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { QuickVendorDialog } from "@/components/local/QuickVendorDialog";
import { useStoreVendors } from "@/hooks/useStoreVendors";
import { VENDOR_TYPES } from "@/lib/local-expenses";
import { type PurchaseForm } from "@/lib/medicine-inventory";

const NO_VENDOR = "none";
const LEGACY_VENDOR = "legacy";

const typeLabel = (type: string | undefined): string => VENDOR_TYPES.find((t) => t.value === type)?.label ?? "";

/**
 * Vendor & Receipt subsection of Add Medicine. The vendor dropdown is fed by the Vendors tab and shows each
 * vendor's type. "Add vendor" opens a popup on top of the form and selects the new vendor.
 */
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
  const vendors = useStoreVendors(storeId);

  // Medicine rows store the vendor name, so the selected vendor is matched by name.
  const savedName = value.vendor_name.trim();
  const selected = savedName ? vendors.find((v) => v.name.trim().toLowerCase() === savedName.toLowerCase()) : undefined;
  const selectValue = selected ? selected.id : savedName ? LEGACY_VENDOR : NO_VENDOR;

  const pickVendor = (id: string) => {
    if (id === NO_VENDOR) {
      onChange({ vendor_name: "", vendor_type: "" });
      return;
    }
    if (id === LEGACY_VENDOR) return;
    const v = vendors.find((x) => x.id === id);
    if (v) onChange({ vendor_name: v.name, vendor_type: v.vendor_type ?? "" });
  };

  return (
    <div className="col-span-full grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="min-w-0 space-y-1.5 sm:col-span-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs">Vendor</Label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-auto px-2 py-1 text-primary"
            onClick={() => setVendorDialogOpen(true)}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Add vendor
          </Button>
        </div>
        <Select value={selectValue} onValueChange={pickVendor}>
          <SelectTrigger aria-label="Vendor" className="w-full text-base">
            <SelectValue placeholder="Select vendor" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_VENDOR}>No vendor</SelectItem>
            {savedName && !selected && <SelectItem value={LEGACY_VENDOR}>{savedName}</SelectItem>}
            {vendors.map((v) => (
              <SelectItem key={v.id} value={v.id}>
                {typeLabel(v.vendor_type) ? `${v.name} (${typeLabel(v.vendor_type)})` : v.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor="vendor-type" className="text-xs">Vendor Type</Label>
        <Input
          id="vendor-type"
          readOnly
          className="w-full bg-muted text-base"
          value={typeLabel(selected?.vendor_type)}
          placeholder="Set by the selected vendor"
        />
      </div>
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor="receipt-number" className="text-xs">Receipt Number</Label>
        <Input id="receipt-number" className="w-full text-base" value={value.receipt_number} onChange={e => onChange({ receipt_number: e.target.value })} placeholder="e.g. RCPT-1001" maxLength={60} />
      </div>
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor="receipt-date" className="text-xs">Receipt Date</Label>
        <Input id="receipt-date" type="date" className="w-full text-base" value={value.receipt_date} onChange={e => onChange({ receipt_date: e.target.value })} />
      </div>
      <QuickVendorDialog
        storeId={storeId}
        open={vendorDialogOpen}
        onOpenChange={setVendorDialogOpen}
        defaultType="inventory"
        onSaved={(v) => onChange({ vendor_name: v.name, vendor_type: v.vendor_type ?? "" })}
      />
    </div>
  );
}
