import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Save, IndianRupee, Clock, Sparkles, Loader2, Zap, Crown, Settings2, Puzzle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import AddonPlanSettings from "@/components/superadmin/AddonPlanSettings";

interface Plan {
  id: string;
  plan_key: string;
  name: string;
  duration_months: number;
  price: number;
  is_active: boolean;
  description: string | null;
  plan_tier: string;
}

const TIER_CONFIG = {
  starter: {
    label: "Starter",
    icon: Zap,
    emoji: "🟢",
    color: "emerald",
    borderClass: "border-emerald-500/40",
    bgClass: "bg-emerald-500/5",
    badgeBg: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
    accentClass: "from-emerald-500/20 to-emerald-400/5",
    iconColor: "text-emerald-500",
  },
  pro: {
    label: "Pro",
    icon: Crown,
    emoji: "🟣",
    color: "purple",
    borderClass: "border-primary/40",
    bgClass: "bg-primary/5",
    badgeBg: "bg-primary/10 text-primary border-primary/20",
    accentClass: "from-primary/20 to-primary/5",
    iconColor: "text-primary",
  },
} as const;

const PlanCard = ({
  plan,
  tierConfig,
  editedPlans,
  saving,
  onSave,
  onChange,
}: {
  plan: Plan;
  tierConfig: (typeof TIER_CONFIG)[keyof typeof TIER_CONFIG];
  editedPlans: Record<string, Partial<Plan>>;
  saving: string | null;
  onSave: (plan: Plan) => void;
  onChange: (planId: string, field: keyof Plan, value: string | number | boolean) => void;
}) => {
  const getVal = (field: keyof Plan) => editedPlans[plan.id]?.[field] ?? plan[field];
  const hasChanges = editedPlans[plan.id] && Object.keys(editedPlans[plan.id]).length > 0;
  const perMonth = Math.round((getVal("price") as number) / plan.duration_months);

  return (
    <Card className={`relative overflow-hidden border ${tierConfig.borderClass} transition-all hover:shadow-lg group`}>
      <div className={`absolute inset-0 bg-gradient-to-br ${tierConfig.accentClass} pointer-events-none`} />
      <CardHeader className="relative pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`p-1.5 rounded-lg ${tierConfig.bgClass}`}>
              <Clock className={`w-4 h-4 ${tierConfig.iconColor}`} />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                {plan.duration_months} Month{plan.duration_months > 1 ? "s" : ""}
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                ₹{perMonth}/mo
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {plan.plan_key === "pro_12" && (
              <Badge className="bg-primary text-primary-foreground text-[10px] px-1.5 py-0">Popular</Badge>
            )}
            <Switch
              checked={getVal("is_active") as boolean}
              onCheckedChange={(v) => onChange(plan.id, "is_active", v)}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="relative space-y-3 pt-0">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Plan Name</Label>
            <Input
              value={getVal("name") as string}
              readOnly
              className="h-8 text-sm bg-muted/50 cursor-default"
            />
          </div>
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
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Description</Label>
          <Textarea
            rows={2}
            className="text-sm resize-none bg-muted/50 cursor-default"
            value={(getVal("description") as string) || ""}
            readOnly
            placeholder="Brief description..."
          />
        </div>
        {hasChanges && (
          <div className="flex justify-end pt-1">
            <Button
              onClick={() => onSave(plan)}
              disabled={saving === plan.id}
              size="sm"
              className="h-7 text-xs px-3"
            >
              {saving === plan.id ? (
                <Loader2 className="w-3 h-3 animate-spin mr-1" />
              ) : (
                <Save className="w-3 h-3 mr-1" />
              )}
              Save Changes
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const TierSection = ({
  tier,
  plans,
  editedPlans,
  saving,
  onSave,
  onChange,
}: {
  tier: keyof typeof TIER_CONFIG;
  plans: Plan[];
  editedPlans: Record<string, Partial<Plan>>;
  saving: string | null;
  onSave: (plan: Plan) => void;
  onChange: (planId: string, field: keyof Plan, value: string | number | boolean) => void;
}) => {
  const config = TIER_CONFIG[tier];
  const TierIcon = config.icon;
  const sorted = [...plans].sort((a, b) => a.duration_months - b.duration_months);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-xl ${config.bgClass} border ${config.borderClass}`}>
          <TierIcon className={`w-5 h-5 ${config.iconColor}`} />
        </div>
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            {config.emoji} {config.label} Plans
          </h3>
          <p className="text-xs text-muted-foreground">
            {sorted.length} plan{sorted.length !== 1 ? "s" : ""} configured
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {sorted.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            tierConfig={config}
            editedPlans={editedPlans}
            saving={saving}
            onSave={onSave}
            onChange={onChange}
          />
        ))}
      </div>
    </div>
  );
};

const PlanSettings = () => {
  const { toast } = useToast();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [editedPlans, setEditedPlans] = useState<Record<string, Partial<Plan>>>({});
  const [registrationFee, setRegistrationFee] = useState<number>(789);
  const [editedFee, setEditedFee] = useState<number | null>(null);
  const [savingFee, setSavingFee] = useState(false);
  const [adminSettingsId, setAdminSettingsId] = useState<string | null>(null);
  const [gstPercent, setGstPercent] = useState<number>(18);
  const [editedGst, setEditedGst] = useState<number | null>(null);
  const [savingGst, setSavingGst] = useState(false);

  useEffect(() => {
    fetchPlans();
    fetchRegistrationFee();
  }, []);

  const fetchPlans = async () => {
    const { data, error } = await supabase
      .from("subscription_plans")
      .select("*")
      .order("duration_months", { ascending: true });
    if (error) {
      toast({ title: "Error fetching plans", description: error.message, variant: "destructive" });
      return;
    }
    setPlans(data || []);
    setLoading(false);
  };

  const fetchRegistrationFee = async () => {
    const { data } = await supabase
      .from("head_admin_settings")
      .select("id, registration_fee, subscription_gst_percent")
      .limit(1)
      .single();
    if (data) {
      setRegistrationFee((data as any).registration_fee ?? 789);
      setGstPercent(Number((data as any).subscription_gst_percent ?? 18));
      setAdminSettingsId((data as any).id);
    }
  };

  const handleSaveGst = async () => {
    if (editedGst === null || !adminSettingsId) return;
    setSavingGst(true);
    const { error } = await supabase
      .from("head_admin_settings")
      .update({ subscription_gst_percent: editedGst, updated_at: new Date().toISOString() } as any)
      .eq("id", adminSettingsId);
    if (error) {
      toast({ title: "Error saving GST", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "GST updated!", description: `New GST: ${editedGst}%` });
      setGstPercent(editedGst);
      setEditedGst(null);
    }
    setSavingGst(false);
  };

  const handleSaveFee = async () => {
    if (editedFee === null || !adminSettingsId) return;
    setSavingFee(true);
    const { error } = await supabase
      .from("head_admin_settings")
      .update({ registration_fee: editedFee, updated_at: new Date().toISOString() } as any)
      .eq("id", adminSettingsId);
    if (error) {
      toast({ title: "Error saving fee", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Registration fee updated!", description: `New fee: ₹${editedFee}` });
      setRegistrationFee(editedFee);
      setEditedFee(null);
    }
    setSavingFee(false);
  };

  const handleChange = (planId: string, field: keyof Plan, value: string | number | boolean) => {
    setEditedPlans((prev) => ({
      ...prev,
      [planId]: { ...prev[planId], [field]: value },
    }));
  };

  const handleSave = async (plan: Plan) => {
    const changes = editedPlans[plan.id];
    if (!changes) return;
    setSaving(plan.id);
    const { error } = await supabase
      .from("subscription_plans")
      .update({ ...changes, updated_at: new Date().toISOString() })
      .eq("id", plan.id);
    if (error) {
      toast({ title: "Error saving plan", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Plan updated!", description: `${plan.name} has been updated successfully.` });
      setEditedPlans((prev) => {
        const next = { ...prev };
        delete next[plan.id];
        return next;
      });
      fetchPlans();
    }
    setSaving(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const starterPlans = plans.filter((p) => p.plan_tier === "starter");
  const proPlans = plans.filter((p) => p.plan_tier === "pro");

  return (
    <div className="space-y-6">
      {/* Plans Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Subscription Plans</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage pricing, names, and availability across all tiers.
          </p>
        </div>
        <Badge variant="outline" className="text-xs gap-1">
          <Sparkles className="w-3 h-3" />
          {plans.length} Plans
        </Badge>
      </div>

      {/* Registration Fee */}
      <Card className="border border-amber-500/30 bg-gradient-to-r from-amber-500/5 to-transparent">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <Settings2 className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <CardTitle className="text-base">Store Registration Fee</CardTitle>
              <CardDescription className="text-xs">One-time fee charged when a new store is created</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3">
            <div className="space-y-1.5 flex-1 max-w-xs">
              <Label className="text-xs text-muted-foreground">Amount (₹)</Label>
              <div className="relative">
                <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="number"
                  className="pl-9"
                  value={editedFee !== null ? editedFee : registrationFee}
                  onChange={(e) => setEditedFee(parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>
            {editedFee !== null && editedFee !== registrationFee && (
              <Button onClick={handleSaveFee} disabled={savingFee} size="sm">
                {savingFee ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Save className="w-4 h-4 mr-1" />}
                Save
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* GST Percentage */}
      <Card className="border border-rose-500/30 bg-gradient-to-r from-rose-500/5 to-transparent">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20">
              <Settings2 className="w-5 h-5 text-rose-500" />
            </div>
            <div>
              <CardTitle className="text-base">Subscription GST</CardTitle>
              <CardDescription className="text-xs">Tax percentage applied at subscription checkout (plan + add-ons)</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3">
            <div className="space-y-1.5 flex-1 max-w-xs">
              <Label className="text-xs text-muted-foreground">GST (%)</Label>
              <div className="relative">
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  className="pr-8"
                  value={editedGst !== null ? editedGst : gstPercent}
                  onChange={(e) => setEditedGst(parseFloat(e.target.value) || 0)}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
              </div>
            </div>
            {editedGst !== null && editedGst !== gstPercent && (
              <Button onClick={handleSaveGst} disabled={savingGst} size="sm">
                {savingGst ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Save className="w-4 h-4 mr-1" />}
                Save
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tier Tabs */}
      <Tabs defaultValue="all" className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-4">
          <TabsTrigger value="all" className="text-xs">All Tiers</TabsTrigger>
          <TabsTrigger value="starter" className="text-xs gap-1">🟢 Starter</TabsTrigger>
          <TabsTrigger value="pro" className="text-xs gap-1">🟣 Pro</TabsTrigger>
          <TabsTrigger value="addons" className="text-xs gap-1">
            <Puzzle className="w-3 h-3" /> Add-ons
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-8">
          {starterPlans.length > 0 && (
            <TierSection tier="starter" plans={starterPlans} editedPlans={editedPlans} saving={saving} onSave={handleSave} onChange={handleChange} />
          )}
          {proPlans.length > 0 && (
            <TierSection tier="pro" plans={proPlans} editedPlans={editedPlans} saving={saving} onSave={handleSave} onChange={handleChange} />
          )}
          <AddonPlanSettings />
        </TabsContent>

        <TabsContent value="starter">
          <TierSection tier="starter" plans={starterPlans} editedPlans={editedPlans} saving={saving} onSave={handleSave} onChange={handleChange} />
        </TabsContent>
        <TabsContent value="pro">
          <TierSection tier="pro" plans={proPlans} editedPlans={editedPlans} saving={saving} onSave={handleSave} onChange={handleChange} />
        </TabsContent>
        <TabsContent value="addons">
          <AddonPlanSettings />
        </TabsContent>
      </Tabs>

      {/* Free Trial Note */}
      <Card className="border-dashed bg-muted/30">
        <CardContent className="flex items-center gap-3 py-3">
          <Sparkles className="w-4 h-4 text-muted-foreground shrink-0" />
          <p className="text-sm text-muted-foreground">
            All stores start with a <strong>3-month free trial</strong>. These plans apply after the trial ends.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default PlanSettings;
