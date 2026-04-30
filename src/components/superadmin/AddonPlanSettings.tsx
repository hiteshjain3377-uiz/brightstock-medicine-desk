import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Save, Loader2, Puzzle, IndianRupee, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ADDON_CATALOG, type AddonKey } from "@/lib/subscription-plans";

interface AddonPlan {
  id: string;
  addon_key: string;
  name: string;
  description: string | null;
  duration_months: number;
  price: number;
  is_active: boolean;
}

const AddonPlanSettings = () => {
  const { toast } = useToast();
  const [plans, setPlans] = useState<AddonPlan[]>([]);
  const [edited, setEdited] = useState<Record<string, Partial<AddonPlan>>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchPlans = async () => {
    const { data, error } = await supabase
      .from("addon_plans" as any)
      .select("*")
      .order("addon_key", { ascending: true })
      .order("duration_months", { ascending: true });
    if (error) {
      toast({ title: "Error fetching add-on plans", description: error.message, variant: "destructive" });
      return;
    }
    setPlans((data as any) || []);
    setLoading(false);
  };

  useEffect(() => { fetchPlans(); }, []);

  const onChange = (id: string, field: keyof AddonPlan, value: any) => {
    setEdited((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  };

  const onSave = async (plan: AddonPlan) => {
    const changes = edited[plan.id];
    if (!changes) return;
    setSaving(plan.id);
    const { error } = await supabase
      .from("addon_plans" as any)
      .update({ ...changes, updated_at: new Date().toISOString() })
      .eq("id", plan.id);
    if (error) {
      toast({ title: "Error saving add-on", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Add-on updated!", description: `${plan.name} (${plan.duration_months}mo) saved.` });
      setEdited((prev) => { const n = { ...prev }; delete n[plan.id]; return n; });
      fetchPlans();
    }
    setSaving(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20">
          <Puzzle className="w-5 h-5 text-blue-500" />
        </div>
        <div>
          <h3 className="text-lg font-semibold">🧩 Optional Add-ons</h3>
          <p className="text-xs text-muted-foreground">
            Sold separately — not included in Starter or Pro plans.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {ADDON_CATALOG.map((addon) => {
        const addonPlans = plans
          .filter((p) => p.addon_key === addon.key)
          .sort((a, b) => a.duration_months - b.duration_months);

        return (
          <div key={addon.key} className="space-y-3">
            <div className="flex items-baseline gap-2">
              <h4 className="text-base font-semibold">{addon.name}</h4>
              <Badge variant="outline" className="text-[10px]">{addon.key}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">{addon.description}</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {addonPlans.map((plan) => {
                const getVal = (f: keyof AddonPlan) => edited[plan.id]?.[f] ?? plan[f];
                const hasChanges = edited[plan.id] && Object.keys(edited[plan.id]).length > 0;
                const perMonth = Math.round((getVal("price") as number) / plan.duration_months);
                return (
                  <Card key={plan.id} className="border border-blue-500/30 bg-blue-500/5">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-blue-500" />
                          <CardTitle className="text-base">
                            {plan.duration_months} Month{plan.duration_months > 1 ? "s" : ""}
                          </CardTitle>
                        </div>
                        <Switch
                          checked={getVal("is_active") as boolean}
                          onCheckedChange={(v) => onChange(plan.id, "is_active", v)}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">₹{perMonth}/mo</p>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">Price (₹)</Label>
                        <div className="relative">
                          <IndianRupee className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                          <Input
                            type="number"
                            className="pl-7 h-8 text-sm font-medium"
                            value={getVal("price") as number}
                            onChange={(e) => onChange(plan.id, "price", parseFloat(e.target.value) || 0)}
                          />
                        </div>
                      </div>
                      {hasChanges && (
                        <div className="flex justify-end">
                          <Button size="sm" className="h-7 text-xs px-3" disabled={saving === plan.id} onClick={() => onSave(plan)}>
                            {saving === plan.id ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
                            Save
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
              {addonPlans.length === 0 && (
                <Card className="md:col-span-3 border-dashed">
                  <CardContent className="py-6 text-center text-sm text-muted-foreground">
                    No pricing tiers found for this add-on.
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        );
      })}
      </div>
    </div>
  );
};

export default AddonPlanSettings;
