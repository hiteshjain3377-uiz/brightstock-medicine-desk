import { useId } from "react";
import { Receipt } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function PosBillGstControl({ inclusive, onChange }: { inclusive: boolean; onChange: (next: boolean) => void }) {
  const id = useId();
  return (
    <div className="p-5 space-y-3">
      <h3 className="flex items-center gap-2 font-semibold"><Receipt className="w-4 h-4" />GST Pricing</h3>
      <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
        <div className="min-w-0 space-y-1">
          <Label htmlFor={id}>Prices Include GST (this bill only)</Label>
          <p className="text-sm text-muted-foreground">{inclusive ? "Inclusive · GST included in prices" : "Exclusive · GST added on top"}</p>
        </div>
        <Switch id={id} className="shrink-0" checked={inclusive} onCheckedChange={onChange} />
      </div>
    </div>
  );
}