import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { ADDON_CATALOG, OFFERED_ADDONS } from "@/lib/subscription-plans";

interface AddonPlan {
  id: string;
  addon_key: string;
  name: string;
  description: string | null;
  duration_months: number;
  price: number;
  is_active: boolean;
}

const DEFAULT_TIERS: Array<{ duration_months: number; price: number }> = [
  { duration_months: 12, price: 1799 },
];

const AddonPlanSettings = () => {
  const { toast } = useToast();
  const [plans, setPlans] = useState<AddonPlan[]>([]);
  const [edited, setEdited] = useState<Record<string, Partial<AddonPlan>>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [seeding, setSeeding] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Combo bundle pricing (all 4 add-ons together)
  const [comboSettingsId, setComboSettingsId] = useState<string | null>(null);
  const [comboPrice, setComboPrice] = useState<number>(0);
  const [editedCombo, setEditedCombo] = useState<number | null>(null);
  const [savingCombo, setSavingCombo] = useState(false);

  const fetchPlans = async () => {
    const { data, error } = await supabase
      .from("medico_addon_plans" as any)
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

  const fetchCombo = async () => {
    const { data } = await supabase
      .from("medico_head_admin_settings")
      .select("id, addon_combo_price")
      .limit(1)
      .single();
    if (data) {
      setComboSettingsId((data as any).id);
      setComboPrice(Number((data as any).addon_combo_price ?? 0));
    }
  };

  useEffect(() => { fetchPlans(); fetchCombo(); }, []);

  const saveCombo = async () => {
    if (editedCombo === null || !comboSettingsId) return;
    setSavingCombo(true);
    const { error } = await supabase
      .from("medico_head_admin_settings")
      .update({ addon_combo_price: editedCombo, updated_at: new Date().toISOString() } as any)
      .eq("id", comboSettingsId);
    if (error) {
      toast({ title: "Error saving combo price", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Combo price updated", description: `New combo price: ₹${editedCombo}` });
      setComboPrice(editedCombo);
      setEditedCombo(null);
    }
    setSavingCombo(false);
  };

  const onChange = (id: string, field: keyof AddonPlan, value: any) => {
    setEdited((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  };

  const onSave = async (plan: AddonPlan) => {
    const changes = edited[plan.id];
    if (!changes) return;
    setSaving(plan.id);
    const { error } = await supabase
      .from("medico_addon_plans" as any)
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

  const onCreateTiers = async (addon: { key: string; name: string; description: string }) => {
    setSeeding(addon.key);
    const rows = DEFAULT_TIERS.map((t) => ({
      addon_key: addon.key,
      name: addon.name,
      description: addon.description,
      duration_months: t.duration_months,
      price: t.price,
      is_active: true,
    }));
    const { error } = await supabase.from("medico_addon_plans" as any).insert(rows);
    if (error) {
      toast({ title: "Failed to create pricing tiers", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Pricing tier created", description: `${addon.name}: 12 months added.` });
      fetchPlans();
    }
    setSeeding(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="border-b border-border pb-2">
        <h3 className="text-sm font-semibold text-foreground uppercase tracking-wide">
          Optional Add-ons
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          Sold separately — not included in Starter or Pro plans.
        </p>
      </div>

      {/* Combo bundle pricing */}
      <Card className="border border-border bg-background">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">All-Add-ons Combo Price (12-month)</CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-2">
          <p className="text-xs text-muted-foreground">
            When a customer selects <strong>all 4 add-ons</strong> at checkout, this single combo
            price replaces the sum of individual add-on prices. The difference is shown as
            <em> Combo Discount</em> in the order summary. Leave 0 to disable.
          </p>
          <div className="flex items-end gap-3 max-w-md">
            <div className="space-y-1.5 flex-1">
              <Label className="text-xs text-muted-foreground">Combo Price (₹)</Label>
              <Input
                type="number"
                className="h-8 text-sm"
                value={editedCombo !== null ? editedCombo : comboPrice}
                onChange={(e) => setEditedCombo(parseFloat(e.target.value) || 0)}
              />
            </div>
            {editedCombo !== null && editedCombo !== comboPrice && (
              <Button onClick={saveCombo} disabled={savingCombo} size="sm" variant="outline" className="h-8">
                {savingCombo && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                Save
              </Button>
            )}
          </div>
        </CardContent>
      </Card>


      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {OFFERED_ADDONS.map((addon) => {
          const addonPlans = plans
            .filter((p) => p.addon_key === addon.key && p.duration_months === 12)
            .sort((a, b) => a.duration_months - b.duration_months);

          return (
            <div key={addon.key} className="space-y-3">
              <div className="flex items-baseline gap-2">
                <h4 className="text-sm font-semibold text-foreground">{addon.name}</h4>
                <Badge variant="outline" className="text-[10px]">{addon.key}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{addon.description}</p>

              <div className="grid grid-cols-1 gap-3">
                {addonPlans.map((plan) => {
                  const getVal = (f: keyof AddonPlan) => edited[plan.id]?.[f] ?? plan[f];
                  const hasChanges = edited[plan.id] && Object.keys(edited[plan.id]).length > 0;
                  const perMonth = Math.round((getVal("price") as number) / plan.duration_months);
                  return (
                    <Card key={plan.id} className="border border-border bg-background">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="text-sm font-medium">
                              {plan.duration_months} Month{plan.duration_months > 1 ? "s" : ""}
                            </CardTitle>
                            <p className="text-xs text-muted-foreground mt-0.5">₹{perMonth}/mo</p>
                          </div>
                          <Switch
                            checked={getVal("is_active") as boolean}
                            onCheckedChange={(v) => onChange(plan.id, "is_active", v)}
                          />
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3 pt-0">
                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground">Price (₹)</Label>
                          <Input
                            type="number"
                            className="h-8 text-sm font-medium"
                            value={getVal("price") as number}
                            onChange={(e) => onChange(plan.id, "price", parseFloat(e.target.value) || 0)}
                          />
                        </div>
                        {hasChanges && (
                          <div className="flex justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs px-3"
                              disabled={saving === plan.id}
                              onClick={() => onSave(plan)}
                            >
                              {saving === plan.id && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                              Save
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
                {addonPlans.length === 0 && (
                  <Card className="border-dashed">
                    <CardContent className="py-6 text-center space-y-3">
                      <p className="text-sm text-muted-foreground">No pricing tiers found.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        disabled={seeding === addon.key}
                        onClick={() => onCreateTiers(addon)}
                      >
                        {seeding === addon.key && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                        Create 12-month tier
                      </Button>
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
