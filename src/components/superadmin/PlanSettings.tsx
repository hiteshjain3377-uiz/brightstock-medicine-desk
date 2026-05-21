import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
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

const PlanCard = ({
  plan,
  editedPlans,
  saving,
  onSave,
  onChange,
}: {
  plan: Plan;
  editedPlans: Record<string, Partial<Plan>>;
  saving: string | null;
  onSave: (plan: Plan) => void;
  onChange: (planId: string, field: keyof Plan, value: string | number | boolean) => void;
}) => {
  const getVal = (field: keyof Plan) => editedPlans[plan.id]?.[field] ?? plan[field];
  const hasChanges = editedPlans[plan.id] && Object.keys(editedPlans[plan.id]).length > 0;
  const perMonth = Math.round((getVal("price") as number) / plan.duration_months);

  return (
    <Card className="border border-border bg-background transition-colors hover:border-foreground/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm font-medium text-foreground">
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
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Plan Name</Label>
            <Input
              value={getVal("name") as string}
              readOnly
              className="h-8 text-sm bg-muted/40 cursor-default"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Price (₹)</Label>
            <Input
              type="number"
              className="h-8 text-sm font-medium"
              value={getVal("price") as number}
              onChange={(e) => onChange(plan.id, "price", parseFloat(e.target.value) || 0)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Description</Label>
          <Textarea
            rows={2}
            className="text-sm resize-none bg-muted/40 cursor-default"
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
              variant="outline"
              className="h-7 text-xs px-3"
            >
              {saving === plan.id && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
              Save Changes
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const TierSection = ({
  label,
  plans,
  editedPlans,
  saving,
  onSave,
  onChange,
}: {
  label: string;
  plans: Plan[];
  editedPlans: Record<string, Partial<Plan>>;
  saving: string | null;
  onSave: (plan: Plan) => void;
  onChange: (planId: string, field: keyof Plan, value: string | number | boolean) => void;
}) => {
  const sorted = [...plans].sort((a, b) => a.duration_months - b.duration_months);

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between border-b border-border pb-2">
        <h3 className="text-sm font-semibold text-foreground uppercase tracking-wide">
          {label} Plans
        </h3>
        <p className="text-xs text-muted-foreground">
          {sorted.length} plan{sorted.length !== 1 ? "s" : ""}
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {sorted.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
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
      .from("menufy_subscription_plans")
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
      .from("menufy_head_admin_settings")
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
      .from("menufy_head_admin_settings")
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
      .from("menufy_head_admin_settings")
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
      .from("menufy_subscription_plans")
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
  const localPlans = plans.filter((p) => p.plan_tier === "local");

  const seedTierPlans = async (
    tier: "local" | "starter" | "pro",
    rows: Array<{ plan_key: string; name: string; duration_months: number; price: number; is_active: boolean; plan_tier: string; description: string }>,
  ) => {
    setSaving(`seed-${tier}`);
    const { error } = await supabase
      .from("menufy_subscription_plans")
      .upsert(rows as any, { onConflict: "plan_key" });
    if (error) {
      toast({ title: `Could not create ${tier} plans`, description: error.message, variant: "destructive" });
    } else {
      toast({ title: `${tier[0].toUpperCase() + tier.slice(1)} plans created`, description: "3 / 6 / 12-month plans are now editable." });
      fetchPlans();
    }
    setSaving(null);
  };

  const LOCAL_SEED = [
    { plan_key: "local_3",  name: "Local", duration_months: 3,  price: 799,  is_active: true, plan_tier: "local", description: "3-month Local plan — data stays on your device" },
    { plan_key: "local_6",  name: "Local", duration_months: 6,  price: 1499, is_active: true, plan_tier: "local", description: "6-month Local plan — data stays on your device" },
    { plan_key: "local_12", name: "Local", duration_months: 12, price: 2799, is_active: true, plan_tier: "local", description: "12-month Local plan — data stays on your device" },
  ];
  const STARTER_SEED = [
    { plan_key: "starter_3",  name: "Starter", duration_months: 3,  price: 999,  is_active: true, plan_tier: "starter", description: "3-month Starter plan" },
    { plan_key: "starter_6",  name: "Starter", duration_months: 6,  price: 1799, is_active: true, plan_tier: "starter", description: "6-month Starter plan" },
    { plan_key: "starter_12", name: "Starter", duration_months: 12, price: 3349, is_active: true, plan_tier: "starter", description: "12-month Starter plan" },
  ];
  const PRO_SEED = [
    { plan_key: "pro_3",  name: "Pro", duration_months: 3,  price: 1999, is_active: true, plan_tier: "pro", description: "3-month Pro plan" },
    { plan_key: "pro_6",  name: "Pro", duration_months: 6,  price: 3499, is_active: true, plan_tier: "pro", description: "6-month Pro plan" },
    { plan_key: "pro_12", name: "Pro", duration_months: 12, price: 5549, is_active: true, plan_tier: "pro", description: "12-month Pro plan" },
  ];

  const TierSectionOrSeed = ({
    label,
    tier,
    tierPlans,
    seed,
    emptyHint,
  }: {
    label: string;
    tier: "local" | "starter" | "pro";
    tierPlans: Plan[];
    seed: typeof LOCAL_SEED;
    emptyHint: string;
  }) =>
    tierPlans.length > 0 ? (
      <TierSection label={label} plans={tierPlans} editedPlans={editedPlans} saving={saving} onSave={handleSave} onChange={handleChange} />
    ) : (
      <div className="space-y-3">
        <div className="flex items-baseline justify-between border-b border-border pb-2">
          <h3 className="text-sm font-semibold text-foreground uppercase tracking-wide">{label} Plans</h3>
          <p className="text-xs text-muted-foreground">0 plans</p>
        </div>
        <div className="border border-dashed border-border rounded-md px-4 py-6 text-center">
          <p className="text-sm text-muted-foreground mb-3">{emptyHint}</p>
          <Button size="sm" onClick={() => seedTierPlans(tier, seed)} disabled={saving === `seed-${tier}`}>
            {saving === `seed-${tier}` && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
            Create 3 / 6 / 12-month {label} plans
          </Button>
        </div>
      </div>
    );

  const LocalSectionOrSeed = () => (
    <TierSectionOrSeed
      label="Local"
      tier="local"
      tierPlans={localPlans}
      seed={LOCAL_SEED}
      emptyHint="Local plans aren't set up yet. Data stays on the customer's device; only license checks go online."
    />
  );
  const StarterSectionOrSeed = () => (
    <TierSectionOrSeed
      label="Starter"
      tier="starter"
      tierPlans={starterPlans}
      seed={STARTER_SEED}
      emptyHint="Starter plans aren't set up yet. Create the default 3 / 6 / 12-month Starter plans to begin editing."
    />
  );
  const ProSectionOrSeed = () => (
    <TierSectionOrSeed
      label="Pro"
      tier="pro"
      tierPlans={proPlans}
      seed={PRO_SEED}
      emptyHint="Pro plans aren't set up yet. Create the default 3 / 6 / 12-month Pro plans to begin editing."
    />
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-foreground">Subscription Plans</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage pricing, names, and availability across all tiers.
          </p>
        </div>
        <Badge variant="outline" className="text-xs">
          {plans.length} Plans
        </Badge>
      </div>

      {/* Settings row: Registration fee + GST */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Store Registration Fee</CardTitle>
            <CardDescription className="text-xs">
              One-time fee charged when a new store is created
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-3">
              <div className="space-y-1.5 flex-1">
                <Label className="text-xs text-muted-foreground">Amount (₹)</Label>
                <Input
                  type="number"
                  value={editedFee !== null ? editedFee : registrationFee}
                  onChange={(e) => setEditedFee(parseFloat(e.target.value) || 0)}
                />
              </div>
              {editedFee !== null && editedFee !== registrationFee && (
                <Button onClick={handleSaveFee} disabled={savingFee} size="sm" variant="outline">
                  {savingFee && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                  Save
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Subscription GST</CardTitle>
            <CardDescription className="text-xs">
              Tax percentage applied at subscription checkout (plan + add-ons)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-3">
              <div className="space-y-1.5 flex-1">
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
                <Button onClick={handleSaveGst} disabled={savingGst} size="sm" variant="outline">
                  {savingGst && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                  Save
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tier Tabs */}
      <Tabs defaultValue="all" className="w-full">
        <TabsList className="grid w-full grid-cols-5 mb-4">
          <TabsTrigger value="all" className="text-xs">All Tiers</TabsTrigger>
          <TabsTrigger value="local" className="text-xs">Local</TabsTrigger>
          <TabsTrigger value="starter" className="text-xs">Starter</TabsTrigger>
          <TabsTrigger value="pro" className="text-xs">Pro</TabsTrigger>
          <TabsTrigger value="addons" className="text-xs">Add-ons</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-8">
          <LocalSectionOrSeed />
          {starterPlans.length > 0 && (
            <TierSection label="Starter" plans={starterPlans} editedPlans={editedPlans} saving={saving} onSave={handleSave} onChange={handleChange} />
          )}
          {proPlans.length > 0 && (
            <TierSection label="Pro" plans={proPlans} editedPlans={editedPlans} saving={saving} onSave={handleSave} onChange={handleChange} />
          )}
          <AddonPlanSettings />
        </TabsContent>

        <TabsContent value="starter">
          <TierSection label="Starter" plans={starterPlans} editedPlans={editedPlans} saving={saving} onSave={handleSave} onChange={handleChange} />
        </TabsContent>
        <TabsContent value="pro">
          <TierSection label="Pro" plans={proPlans} editedPlans={editedPlans} saving={saving} onSave={handleSave} onChange={handleChange} />
        </TabsContent>
        <TabsContent value="local">
          <LocalSectionOrSeed />
        </TabsContent>
        <TabsContent value="addons">
          <AddonPlanSettings />
        </TabsContent>
      </Tabs>

      {/* Free Trial Note */}
      <div className="border border-dashed border-border rounded-md px-4 py-3">
        <p className="text-sm text-muted-foreground">
          All stores start with a <strong className="text-foreground">3-month free trial</strong>. These plans apply after the trial ends.
        </p>
      </div>
    </div>
  );
};

export default PlanSettings;
