import { useEffect, useState } from "react";
import { Receipt } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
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
        <RadioGroup value={include ? "include" : "exclude"} onValueChange={save} disabled={loading || saving} className="grid gap-3 md:grid-cols-2">
          <Label htmlFor="gst-exclude" className="flex items-start gap-3 p-4 border rounded-lg cursor-pointer">
            <RadioGroupItem id="gst-exclude" value="exclude" className="mt-1" />
            <div className="space-y-1">
              <p className="font-medium">Exclude GST</p>
              <p className="text-sm text-muted-foreground font-normal">GST is added on top. Item ₹100 at 18% → bill ₹118.</p>
            </div>
          </Label>
          <Label htmlFor="gst-include" className="flex items-start gap-3 p-4 border rounded-lg cursor-pointer">
            <RadioGroupItem id="gst-include" value="include" className="mt-1" />
            <div className="space-y-1">
              <p className="font-medium">Include GST</p>
              <p className="text-sm text-muted-foreground font-normal">Price already has GST. Item ₹118 at 18% → bill ₹118 (₹18 GST shown inside).</p>
            </div>
          </Label>
        </RadioGroup>
      </CardContent>
    </Card>
  );
}
