import { useEffect, useId, useState } from "react";
import { Calculator } from "lucide-react";
import { readStoreRoundOff, saveStoreRoundOff } from "@/lib/store-round-off";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { ModuleCardHeader } from "@/components/store/ModuleCardHeader";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export function RoundOffSettingCard({ storeId }: { storeId: string }) {
  const id = useId();
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setBusy(true); setError(false);
    readStoreRoundOff(storeId).then(value => { if (active) setEnabled(value); })
      .catch(() => { if (active) setError(true); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [storeId]);
  const save = async (next: boolean) => {
    setBusy(true);
    try {
      await saveStoreRoundOff(storeId, next);
      setEnabled(next);
      toast({ title: next ? "Round-off enabled and saved" : "Round-off disabled and saved" });
    } catch (e) {
      toast({ title: "Round-off was not saved", description: e instanceof Error ? e.message : "Please retry.", variant: "destructive" });
    } finally { setBusy(false); }
  };
  return <Card className="md:col-span-2">
    <ModuleCardHeader icon={Calculator} title="Grand Total Round-off" description="Choose whole-number totals or the actual amount with decimals." />
    <CardContent className="space-y-4 min-w-0">
      {error && <p role="alert" className="text-sm text-destructive mb-3">Round-off settings could not be loaded. Reopen Settings to retry.</p>}
      <div className="flex items-center justify-between gap-4 border rounded-lg p-4">
        <div className="min-w-0 space-y-1"><Label htmlFor={id} className="text-sm font-semibold">Round off grand total</Label><p className="text-xs text-muted-foreground mt-1 break-words">On: always rounds up, ₹556.10 → ₹557.00. Off: ₹556.10.</p></div>
        <Switch id={id} className="shrink-0" checked={enabled} disabled={busy || error} onCheckedChange={save} />
      </div>
      <p role="status" className="text-xs text-muted-foreground mt-2">{busy ? "Loading / saving…" : error ? "Not loaded" : enabled ? "Saved · Round-off on" : "Saved · Round-off off"}</p>
    </CardContent>
  </Card>;
}