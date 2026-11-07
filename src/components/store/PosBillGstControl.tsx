import { useId, useState } from "react";
import { ExternalLink, Info, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function PosBillGstControl({ inclusive, onChange, defaultInclusive }: { inclusive: boolean; onChange: (next: boolean) => void; defaultInclusive: boolean }) {
  const id = useId();
  const [infoOpen, setInfoOpen] = useState(false);
  return (
    <div className="px-6 pt-6 pb-6 space-y-4">
      <div className="flex items-center gap-2 pr-6">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Receipt className="w-5 h-5 shrink-0" />GST Pricing</h3>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="GST pricing information" title="GST pricing information" aria-haspopup="dialog" aria-expanded={infoOpen} aria-controls={`${id}-information`} onClick={() => setInfoOpen(true)}>
          <Info className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
        <div className="min-w-0 space-y-1">
          <Label htmlFor={id} className="font-medium">Prices Include GST (this bill only)</Label>
          <p className="text-sm text-muted-foreground">{inclusive ? "On · GST included in prices" : "Off · GST added on top"} · Resets to Settings default ({defaultInclusive ? "On" : "Off"}) after this bill</p>
        </div>
        <Switch id={id} className="shrink-0" checked={inclusive} onCheckedChange={onChange} />
      </div>
      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent id={`${id}-information`} className="z-[60] max-w-xl max-h-[85dvh] overflow-y-auto" aria-describedby={undefined}>
          <DialogHeader className="pr-6 text-left">
            <DialogTitle className="flex items-center gap-2"><Info className="h-5 w-5 shrink-0" />GST Pricing Information</DialogTitle>
          </DialogHeader>
          <section aria-label="GST pricing explanation" className="space-y-4 text-sm leading-relaxed">
            <div className="space-y-2">
              <h3 className="font-semibold">Why is this option available?</h3>
              <p className="text-muted-foreground">This option allows you to include GST within the displayed prices instead of adding GST separately to the customer's bill.</p>
            </div>
            <div className="space-y-2">
              <h3 className="font-semibold">How does it work?</h3>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                <li>Customers see one final price, inclusive of applicable GST.</li>
                <li>No additional GST amount is added on top of the displayed price.</li>
                <li>GST is calculated from the inclusive amount as per the applicable tax rate.</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h3 className="font-semibold">Important GST Compliance Notice</h3>
              <p className="text-muted-foreground">Enabling this option does not remove, waive or bypass any GST obligation. Applicable GST must still be calculated, reported and paid in accordance with GST regulations. Your business must continue following all applicable invoicing and tax compliance requirements.</p>
            </div>
            <a href="https://cbic-gst.gov.in/pdf/01012022-CGST-Rules-2017-amended_Part-A.pdf" target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-2 text-primary underline underline-offset-4">
              <span>Learn more: CBIC – GST Rules, Rule 35 (Inclusive GST Calculation)</span>
              <ExternalLink className="h-4 w-4 mt-1 shrink-0" />
            </a>
          </section>
        </DialogContent>
      </Dialog>
    </div>
  );
}