import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getTierFromPlanType, type PlanTier } from "@/lib/subscription-plans";

interface UseSubscriptionTierResult {
  tier: PlanTier;
  isLoading: boolean;
  isPro: boolean;
  isGrowth: boolean;
  isGrowthOrAbove: boolean;
  planType: string | null;
}

export const useSubscriptionTier = (storeId: string | null): UseSubscriptionTierResult => {
  const [tier, setTier] = useState<PlanTier>("starter");
  const [planType, setPlanType] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!storeId) {
      setIsLoading(false);
      return;
    }

    const fetchTier = async () => {
      const { data: subs } = await supabase
        .from("store_subscriptions")
        .select("plan_type, end_date, payment_status, amount")
        .eq("store_id", storeId)
        .in("payment_status", ["completed", "paid"])
        .order("created_at", { ascending: false });

      if (subs && subs.length > 0) {
        const activeSub = subs.find(s => {
          if (!s.end_date) return true;
          return new Date(s.end_date) > new Date();
        });

        if (activeSub) {
          if (activeSub.amount === 0) {
            setTier("starter");
          } else {
            setTier(getTierFromPlanType(activeSub.plan_type));
          }
          setPlanType(activeSub.plan_type);
        }
      }

      setIsLoading(false);
    };

    fetchTier();
  }, [storeId]);

  return {
    tier,
    isLoading,
    isPro: tier === "pro",
    isGrowth: tier === "growth",
    isGrowthOrAbove: tier === "growth" || tier === "pro",
    planType,
  };
};
