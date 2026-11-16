import { useEffect, useState } from "react";
import { Crown, Save, Percent } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useCurrency } from "@/hooks/useCurrency";
import { membershipMinimumError } from "@/lib/membership-minimum";
import { readMembershipMinimums, saveMembershipPlan } from "@/lib/membership-plan-service";

type Tier = "bronze" | "silver" | "gold";
const TIERS: { key: Tier; label: string; color: string }[] = [
  { key: "bronze", label: "Bronze", color: "from-amber-700 to-amber-500" },
  { key: "silver", label: "Silver", color: "from-slate-400 to-slate-200" },
  { key: "gold", label: "Gold", color: "from-yellow-500 to-yellow-300" },
];

interface PlanRow {
  id?: string;
  tier: Tier;
  is_enabled: boolean;
  price: string;
  duration_months: string;
  special_discount_percentage: string;
  birthday_discount_percentage: string;
  min_order_value: string;
}

const blankPlan = (tier: Tier): PlanRow => ({
  tier,
  is_enabled: true,
  price: "",
  duration_months: "12",
  special_discount_percentage: "",
  birthday_discount_percentage: "",
  min_order_value: "",
});

export const MembershipPlansSection = ({ storeId }: { storeId: string }) => {
  const cs = useCurrency(storeId);
  const [plans, setPlans] = useState<Record<Tier, PlanRow>>({
    bronze: blankPlan("bronze"),
    silver: blankPlan("silver"),
    gold: blankPlan("gold"),
  });
  const [saving, setSaving] = useState<Tier | null>(null);

  useEffect(() => {
    (async () => {
      let minimums: Awaited<ReturnType<typeof readMembershipMinimums>>;
      try { minimums = await readMembershipMinimums(storeId); }
      catch { toast.error("Could not load membership minimums. Please reconnect and retry."); return; }
      const { data } = await supabase
        .from("medico_membership_plans" as any)
        .select("*")
        .eq("store_id", storeId);
      if (data) {
        const next = { bronze: blankPlan("bronze"), silver: blankPlan("silver"), gold: blankPlan("gold") };
        (data as any[]).forEach((p) => {
          if (TIERS.find((t) => t.key === p.tier)) {
            next[p.tier as Tier] = {
              id: p.id,
              tier: p.tier,
              is_enabled: !!p.is_enabled,
              price: String(p.price ?? ""),
              duration_months: String(p.duration_months ?? 12),
              special_discount_percentage: String(p.special_discount_percentage ?? ""),
              birthday_discount_percentage: String(p.birthday_discount_percentage ?? ""),
              min_order_value: String(minimums[p.tier as Tier] ?? ""),
            };
          }
        });
        setPlans(next);
      }
    })();
  }, [storeId]);

  const update = (tier: Tier, patch: Partial<PlanRow>) =>
    setPlans((p) => ({ ...p, [tier]: { ...p[tier], ...patch } }));

  const savePlan = async (tier: Tier) => {
    const p = plans[tier];
    const price = parseFloat(p.price);
    const duration = parseInt(p.duration_months);
    const discount = parseFloat(p.special_discount_percentage || "0");
    const bdayDiscount = parseFloat(p.birthday_discount_percentage || "0");
    if (isNaN(price) || price < 0) return toast.error("Enter a valid price");
    if (isNaN(duration) || duration <= 0) return toast.error("Enter valid duration in months");
    if (isNaN(discount) || discount < 0 || discount > 100) return toast.error("Discount must be 0-100");
    if (isNaN(bdayDiscount) || bdayDiscount < 0 || bdayDiscount > 100) return toast.error("Birthday discount must be 0-100");
    const minimumError = membershipMinimumError(p.min_order_value);
    if (minimumError) return toast.error(minimumError);

    setSaving(tier);
    const payload = {
      store_id: storeId,
      tier,
      is_enabled: p.is_enabled,
      price,
      duration_months: duration,
      special_discount_percentage: discount,
      birthday_discount_percentage: bdayDiscount,
    };
    try {
      const id = await saveMembershipPlan(storeId, tier, payload, p.min_order_value.trim() ? Number(p.min_order_value) : null);
      if (id) update(tier, { id });
      toast.success(`${tier[0].toUpperCase() + tier.slice(1)} plan saved`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save plan");
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Crown className="w-5 h-5" />
          Membership Plans
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Sell paid Bronze / Silver / Gold memberships with special discounts, members-only offers and birthday rewards.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {TIERS.map(({ key, label, color }) => {
            const p = plans[key];
            return (
              <div key={key} className="rounded-lg border border-border overflow-hidden bg-card">
                <div className={`bg-gradient-to-r ${color} p-3 flex items-center justify-between`}>
                  <div className="flex items-center gap-2 text-white drop-shadow">
                    <Crown className="w-4 h-4" />
                    <span className="font-bold">{label}</span>
                  </div>
                  <Switch
                    checked={p.is_enabled}
                    onCheckedChange={(v) => update(key, { is_enabled: v })}
                  />
                </div>
                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">Price ({cs})</Label>
                      <Input
                        type="number"
                        placeholder="e.g., 499"
                        value={p.price}
                        onChange={(e) => update(key, { price: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Valid (months)</Label>
                      <Input
                        type="number"
                        placeholder="12"
                        value={p.duration_months}
                        onChange={(e) => update(key, { duration_months: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs flex items-center gap-1">
                      <Percent className="w-3 h-3" /> Special Discount %
                    </Label>
                    <Input
                      type="number"
                      placeholder="e.g., 10"
                      value={p.special_discount_percentage}
                      onChange={(e) => update(key, { special_discount_percentage: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-xs flex items-center gap-1">
                      <Percent className="w-3 h-3" /> Birthday Discount %
                    </Label>
                    <Input
                      type="number"
                      placeholder="e.g., 20"
                      value={p.birthday_discount_percentage}
                      onChange={(e) => update(key, { birthday_discount_percentage: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`membership-minimum-${key}`} className="text-xs">Min. order value ({cs}) — optional</Label>
                    <Input id={`membership-minimum-${key}`} type="number" min="0" step="0.01" placeholder="No minimum" value={p.min_order_value} onChange={(e) => update(key, { min_order_value: e.target.value })} />
                  </div>
                  <Button
                    className="w-full"
                    onClick={() => savePlan(key)}
                    disabled={saving === key}
                  >
                    {saving === key ? (
                      <span className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Saving...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Save className="w-4 h-4" />
                        Save {label} Plan
                      </span>
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
