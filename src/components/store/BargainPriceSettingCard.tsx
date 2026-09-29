import { useEffect, useState } from "react";
import { Handshake } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

/** Admin module toggle for the Bargain Price feature (salezy_stores.bargain_price_enabled). */
export function BargainPriceSettingCard({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (supabase as any)
      .from("salezy_stores")
      .select("bargain_price_enabled")
      .eq("id", storeId)
      .maybeSingle()
      .then(({ data }: any) => {
        if (!active) return;
        setEnabled(!!data?.bargain_price_enabled);
        setLoading(false);
      });
    return () => { active = false; };
  }, [storeId]);

  const toggle = async (next: boolean) => {
    setSaving(true);
    setEnabled(next);
    const { error } = await (supabase as any)
      .from("salezy_stores")
      .update({ bargain_price_enabled: next })
      .eq("id", storeId);
    setSaving(false);
    if (error) {
      setEnabled(!next);
      toast({ title: "Could not update Bargain Price", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: next ? "Bargain Price turned on" : "Bargain Price turned off" });
  };

  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Handshake className="w-5 h-5" /> Bargain Price
        </CardTitle>
        <CardDescription>
          Let staff set a negotiated selling price for an item in the billing cart (e.g. MRP ₹1000, sold at ₹800).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="bargain-toggle" className="text-sm">Enable Bargain Price</Label>
          <Switch id="bargain-toggle" checked={enabled} disabled={loading || saving} onCheckedChange={toggle} />
        </div>
      </CardContent>
    </Card>
  );
}
