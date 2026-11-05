import { useEffect, useId, useRef, useState } from "react";
import { Receipt } from "lucide-react";
import { readPosGstSettings, savePosGstSetting, type PosGstSettings } from "@/lib/pos-gst-settings";
import { useToast } from "@/hooks/use-toast";
import { isOnlineNow } from "@/lib/offline/connectivity";
import { getStorageModeSync } from "@/lib/storage-mode";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

/** Persistent default for new bills; POS overrides are handled separately without writes. */
export function GstPricingModeCard({ storeId, onSaved }: { storeId: string; onSaved?: (settings: PosGstSettings) => void }) {
  const toggleId = useId();
  const generation = useRef(0);
  const [readError, setReadError] = useState(false);
  const { toast } = useToast();
  const [include, setInclude] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const request = ++generation.current;
    setSaving(false);
    setLoading(true);
    setReadError(false);
    readPosGstSettings(storeId)
      .then((settings) => {
        if (!active || request !== generation.current) return;
        setInclude(settings.prices_include_gst);
        setLoading(false);
      }).catch(() => { if (active && request === generation.current) { setReadError(true); setLoading(false); } });
    return () => { active = false; ++generation.current; };
  }, [storeId]);

  const save = async (next: boolean) => {
    if (!isOnlineNow() && getStorageModeSync(storeId) !== "local") {
      toast({ title: "Connect to save GST pricing", variant: "destructive" });
      return;
    }
    const request = ++generation.current;
    setSaving(true);
    try {
      const settings = await savePosGstSetting(storeId, "prices_include_gst", next);
      if (request !== generation.current) return;
      setInclude(next);
      onSaved?.(settings);
      toast({ title: next ? "GST-inclusive pricing saved" : "GST-exclusive pricing saved" });
    } catch (error) {
      if (request !== generation.current) return;
      toast({ title: "Could not update GST pricing", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    } finally {
      if (request === generation.current) setSaving(false);
    }
  };

  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Receipt className="w-5 h-5 shrink-0" /> GST Pricing Inclusive/Exclusive
        </CardTitle>
        <CardDescription>Choose whether your item prices already include GST or GST is added on top at billing.</CardDescription>
      </CardHeader>
      <CardContent>
        {readError && <p role="alert" className="text-sm text-destructive mb-3">GST settings could not be loaded. Reopen this control to try again.</p>}
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="space-y-1 min-w-0">
            <Label htmlFor={toggleId} className="font-medium">Prices Include GST</Label>
            <p className="text-sm text-muted-foreground">
              On: prices include GST (₹118 at 18% → total ₹118). Off: GST is added on top (₹100 at 18% → total ₹118).
            </p>
          </div>
          <Switch className="shrink-0 ml-4" id={toggleId} checked={include} disabled={loading || saving || readError} onCheckedChange={save} />
        </div>
      </CardContent>
    </Card>
  );
}
