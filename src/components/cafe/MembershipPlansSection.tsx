import { useEffect, useState } from "react";
import { Crown, Save, Gift, Percent, Cake, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency } from "@/hooks/useCurrency";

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
  members_only_offer: string;
  birthday_reward: string;
  birthday_discount_percentage: string;
}

const blankPlan = (tier: Tier): PlanRow => ({
  tier,
  is_enabled: true,
  price: "",
  duration_months: "12",
  special_discount_percentage: "",
  members_only_offer: "",
  birthday_reward: "",
  birthday_discount_percentage: "",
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
      const { data } = await supabase
        .from("membership_plans" as any)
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
              members_only_offer: p.members_only_offer || "",
              birthday_reward: p.birthday_reward || "",
              birthday_discount_percentage: String(p.birthday_discount_percentage ?? ""),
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

    setSaving(tier);
    const payload = {
      store_id: storeId,
      tier,
      is_enabled: p.is_enabled,
      price,
      duration_months: duration,
      special_discount_percentage: discount,
      birthday_discount_percentage: bdayDiscount,
      members_only_offer: p.members_only_offer.trim() || null,
      birthday_reward: p.birthday_reward.trim() || null,
    };
    let error;
    if (p.id) {
      ({ error } = await (supabase as any).from("membership_plans").update(payload).eq("id", p.id));
    } else {
      const res = await (supabase as any)
        .from("membership_plans")
        .upsert(payload, { onConflict: "store_id,tier" })
        .select("id")
        .single();
      error = res.error;
      if (res.data?.id) update(tier, { id: res.data.id });
    }
    setSaving(null);
    if (error) {
      console.error(error);
      toast.error("Failed to save plan");
    } else {
      toast.success(`${tier[0].toUpperCase() + tier.slice(1)} plan saved`);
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
                      <Cake className="w-3 h-3" /> Birthday Reward
                    </Label>
                    <Textarea
                      rows={2}
                      placeholder="e.g., Free birthday cake"
                      value={p.birthday_reward}
                      onChange={(e) => update(key, { birthday_reward: e.target.value })}
                    />
                    <div className="mt-2">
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
