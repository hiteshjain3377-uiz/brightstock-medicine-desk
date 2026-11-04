import { useEffect, useId, useState } from "react";
import { Receipt } from "lucide-react";
import { readPosGstSettings, savePosGstSetting, type PosGstSettings } from "@/lib/pos-gst-settings";
import { useToast } from "@/hooks/use-toast";
import { isOnlineNow } from "@/lib/offline/connectivity";
import { getStorageModeSync } from "@/lib/storage-mode";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

/** Settings controls price treatment; the embedded POS control gates GST independently. */
export function GstPricingModeCard({ storeId, onSaved, embedded = false }: { storeId: string; onSaved?: (settings: PosGstSettings) => void; embedded?: boolean }) {
  const toggleId = useId();
  const { toast } = useToast();
  const [include, setInclude] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    readPosGstSettings(storeId)
      .then((settings) => {
        if (!active) return;
        setInclude(embedded ? settings.gst_enabled : settings.prices_include_gst);
        setLoading(false);
      }).catch(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [storeId, embedded]);

  const save = async (next: boolean) => {
    if (!isOnlineNow() && getStorageModeSync(storeId) !== "local") {
      toast({ title: "Connect to save GST pricing", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const settings = await savePosGstSetting(storeId, embedded ? "gst_enabled" : "prices_include_gst", next);
      setInclude(next);
      onSaved?.(settings);
      toast({ title: embedded ? (next ? "GST enabled" : "GST disabled") : (next ? "GST-inclusive pricing saved" : "GST-exclusive pricing saved") });
    } catch (error) {
      toast({ title: "Could not update GST pricing", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className={embedded ? "border-0 shadow-none" : "md:col-span-2"}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Receipt className="w-5 h-5 shrink-0" /> {embedded ? "GST Pricing" : "GST Pricing Inclusive/Exclusive"}
        </CardTitle>
        {!embedded && <CardDescription>Choose whether your item prices already include GST or GST is added on top at billing.</CardDescription>}
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="space-y-1 min-w-0">
            <Label htmlFor={toggleId} className="font-medium">{embedded ? "Enable GST" : "Prices Include GST"}</Label>
            <p className="text-sm text-muted-foreground">
              {embedded ? (include ? "On · GST applies using your inclusive/exclusive setting" : "Off · No GST") : "When enabled, item prices already include GST (₹118 at 18% → bill ₹118, ₹18 GST shown inside). When off, GST is added on top (₹100 at 18% → bill ₹118). Applies when GST is enabled in POS."}
            </p>
          </div>
          <Switch className="shrink-0 ml-4" id={toggleId} checked={include} disabled={loading || saving} onCheckedChange={save} />
        </div>
      </CardContent>
    </Card>
  );
}
