import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PURCHASE_UNITS, SUB_UNITS, unitGroup, purchaseUnitLabel } from "@/lib/purchase-units";

interface Props {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  placeholder?: string;
}

export const PurchaseUnitSelect = ({ value, onChange, className, placeholder = "Unit" }: Props) => {
  const [group, setGroup] = useState<string | null>(null);
  const current = value ? unitGroup(value) : "none";
  const subs = group ? SUB_UNITS[group] : null;
  return (
    <>
      <Select
        value={current}
        onValueChange={v => {
          if (v === "none") return onChange("");
          if (SUB_UNITS[v]) return setGroup(v);
          onChange(v);
        }}
      >
        <SelectTrigger className={className}>
          <span className={value ? "" : "text-muted-foreground"}>{value ? purchaseUnitLabel(value) : placeholder}</span>
        </SelectTrigger>
        <SelectContent className="max-h-72">
          <SelectItem value="none">Not set</SelectItem>
          {PURCHASE_UNITS.map(u => <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>)}
        </SelectContent>
      </Select>
      <Dialog open={!!group} onOpenChange={o => !o && setGroup(null)}>
        <DialogContent className="max-w-xs">
          <DialogHeader><DialogTitle className="text-base">Choose unit</DialogTitle></DialogHeader>
          <div className="grid gap-2">
            {subs?.map(s => (
              <Button key={s.value} type="button" variant={value === s.value ? "default" : "outline"}
                onClick={() => { onChange(s.value); setGroup(null); }}>
                {s.label}
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
