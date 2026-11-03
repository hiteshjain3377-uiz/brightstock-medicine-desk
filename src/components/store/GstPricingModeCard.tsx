import { useEffect, useId, useState } from "react";
import { Receipt } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { cq, ck, writeCached } from "@/lib/offline/cached-query";
import { isOnlineNow } from "@/lib/offline/connectivity";
import { getStorageModeSync } from "@/lib/storage-mode";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

/** Shared GST on/off control; on retains GST-inclusive item prices. */
export function GstPricingModeCard({ storeId, onSaved, embedded = false }: { storeId: string; onSaved?: (include: boolean) => void; embedded?: boolean }) {
  const toggleId = useId();
  const { toast } = useToast();
  const [include, setInclude] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    cq(ck(storeId, "store:gst_mode"), () => (supabase as any).from("salezy_stores").select("prices_include_gst").eq("id", storeId).maybeSingle(), { fresh: true })
      .then(({ data }: any) => {
        if (!active) return;
        setInclude(!!data?.prices_include_gst);
        setLoading(false);
      });
    return () => { active = false; };
  }, [storeId]);

  const save = async (next: boolean) => {
    if (!isOnlineNow() && getStorageModeSync(storeId) !== "local") {
      toast({ title: "Connect to save GST pricing", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await (supabase as any).from("salezy_stores").update({ prices_include_gst: next }).eq("id", storeId).select("prices_include_gst").single();
      if (error) throw error;
      if (!data || data.prices_include_gst !== next) throw new Error("GST setting was not saved. Please try again.");
      await writeCached(ck(storeId, "store:gst_mode"), { prices_include_gst: next });
      setInclude(next);
      onSaved?.(next);
      toast({ title: next ? "GST enabled" : "GST disabled" });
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
          <Receipt className="w-5 h-5" /> GST Pricing
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="space-y-1 min-w-0">
            <Label htmlFor={toggleId} className="font-medium">Enable GST</Label>
            <p className="text-sm text-muted-foreground">
              {include ? "On · Prices include GST" : "Off · No GST"}
            </p>
          </div>
          <Switch className="shrink-0 ml-4" id={toggleId} checked={include} disabled={loading || saving} onCheckedChange={save} />
        </div>
      </CardContent>
    </Card>
  );
}
