import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { getEffectivePlanType, getTierFromSubscription, type PlanTier } from "@/lib/subscription-plans";

interface UseSubscriptionTierResult {
  tier: PlanTier;
  isLoading: boolean;
  isPro: boolean;
  isLocal: boolean;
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
        .from("salezy_store_subscriptions")
        .select("plan_type, upi_transaction_id, end_date, payment_status, amount")
        .eq("store_id", storeId)
        .in("payment_status", ["completed", "paid"])
        .order("created_at", { ascending: false });

      if (subs && subs.length > 0) {
        const activeSub = subs.find(s => {
          if (!s.end_date) return true;
          return new Date(s.end_date) > new Date();
        });

        if (activeSub) {
          const resolvedPlanType = getEffectivePlanType(activeSub.plan_type, activeSub.upi_transaction_id);
          const resolvedTier = getTierFromSubscription(activeSub.plan_type, activeSub.upi_transaction_id);
          // amount === 0 means free starter — but only downgrade non-local plans.
          if (activeSub.amount === 0 && resolvedTier !== "local") {
            setTier("starter");
          } else {
            setTier(resolvedTier);
          }
          setPlanType(resolvedPlanType);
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
    isLocal: tier === "local",
    planType,
  };
};
