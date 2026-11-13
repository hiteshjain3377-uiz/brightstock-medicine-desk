import { useEffect, useState } from "react";
import { Handshake, CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

/** Admin module toggle for the Bargain Price feature (medico_stores.bargain_price_enabled). */
export function BargainPriceSettingCard({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (supabase as any)
      .from("medico_stores")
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
      .from("medico_stores")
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
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="space-y-1">
            <Label htmlFor="bargain-toggle" className="font-medium">Enable Bargain Price</Label>
            <p className="text-sm text-muted-foreground">
              When enabled, each item in the billing cart gets a <strong>Bargain price / unit</strong> box. Orders sold at a bargain price show both the original and the sold price.
            </p>
          </div>
          <Switch id="bargain-toggle" checked={enabled} disabled={loading || saving} onCheckedChange={toggle} />
        </div>
        {enabled && (
          <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-3 rounded">
            <CheckCircle2 className="w-4 h-4" />
            <span>Bargain Price is active. Staff can set a negotiated price for any item while billing.</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
