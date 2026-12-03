import { useState, type FormEvent } from "react";
import { Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { GSTIN_PATTERN, VENDOR_TYPES, saveVendor, type ExpenseVendor } from "@/lib/local-expenses";

interface QuickVendorDialogProps {
  storeId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: string;
  /** Called after the vendor is saved, so the open form can select it. */
  onSaved: (vendor: ExpenseVendor) => void | Promise<void>;
}

/** Small "Add vendor" dialog opened from the expense forms, so the admin does not leave the form. */
export function QuickVendorDialog({ storeId, open, onOpenChange, defaultType = "inventory", onSaved }: QuickVendorDialogProps) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [vendorType, setVendorType] = useState(defaultType);
  const [phone, setPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setName("");
    setVendorType(defaultType);
    setPhone("");
    setGstin("");
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const gst = gstin.trim().toUpperCase();
    if (!trimmedName) {
      toast({ title: "Enter the vendor name", variant: "destructive" });
      return;
    }
    if (gst && !GSTIN_PATTERN.test(gst)) {
      toast({ title: "Check the GST number", description: "GSTIN must be a valid 15-character GSTIN.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const saved = await saveVendor(storeId, {
        name: trimmedName,
        phone: phone.trim(),
        gstin: gst,
        address: "",
        vendor_type: vendorType,
        status: "active",
      });
      toast({ title: "Vendor added" });
      reset();
      onOpenChange(false);
      await onSaved(saved);
    } catch (err) {
      toast({ title: "Could not save vendor", description: String(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add vendor</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="min-w-0 space-y-4">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="qv-name">Vendor name *</Label>
            <Input
              id="qv-name"
              placeholder="Vendor name"
              className="h-11 w-full text-base"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label>Vendor type</Label>
            <Select value={vendorType} onValueChange={setVendorType}>
              <SelectTrigger className="h-11 w-full text-base">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VENDOR_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="qv-phone">Phone</Label>
            <Input
              id="qv-phone"
              type="tel"
              inputMode="tel"
              placeholder="Optional"
              className="h-11 w-full text-base"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="qv-gstin">GST number</Label>
            <Input
              id="qv-gstin"
              placeholder="15-character GSTIN (optional)"
              maxLength={15}
              className="h-11 w-full text-base uppercase"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
            />
          </div>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => handleOpenChange(false)}>
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              <Save className="mr-2 h-4 w-4" />
              Save vendor
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
