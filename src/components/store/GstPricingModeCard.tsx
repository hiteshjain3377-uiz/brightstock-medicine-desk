import { useEffect, useState } from "react";
import { Receipt } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

/** Module: item prices include or exclude GST (salezy_stores.prices_include_gst). */
export function GstPricingModeCard({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [include, setInclude] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (supabase as any).from("salezy_stores").select("prices_include_gst").eq("id", storeId).maybeSingle()
      .then(({ data }: any) => {
        if (!active) return;
        setInclude(!!data?.prices_include_gst);
        setLoading(false);
      });
    return () => { active = false; };
  }, [storeId]);

  const save = async (value: string) => {
    const next = value === "include";
    setSaving(true);
    setInclude(next);
    const { error } = await (supabase as any).from("salezy_stores").update({ prices_include_gst: next }).eq("id", storeId);
    setSaving(false);
    if (error) {
      setInclude(!next);
      toast({ title: "Could not update GST pricing", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: next ? "Item prices now include GST" : "Item prices now exclude GST" });
  };

  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Receipt className="w-5 h-5" /> GST Pricing
        </CardTitle>
        <CardDescription>Choose whether your item prices already include GST or GST is added on top at billing.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="space-y-1">
            <Label htmlFor="gst-include-toggle" className="font-medium">Prices Include GST</Label>
            <p className="text-sm text-muted-foreground">
              When enabled, item prices already include GST (₹118 at 18% → bill ₹118, ₹18 GST shown inside). When off, GST is added on top (₹100 at 18% → bill ₹118).
            </p>
          </div>
          <Switch id="gst-include-toggle" checked={include} disabled={loading || saving} onCheckedChange={(v) => save(v ? "include" : "exclude")} />
        </div>
      </CardContent>
    </Card>
  );
}
