import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
  STARTER_PLANS,
  PRO_PLANS,
  LOCAL_PLANS,
  buildPlanFromDb,
  calculateSavings,
  type SubscriptionPlan,
} from "@/lib/subscription-plans";

/** Fetches subscription plans from DB; falls back to hardcoded plans. */
export const useDbPlans = () => {
  const [starterPlans, setStarterPlans] = useState<SubscriptionPlan[]>(STARTER_PLANS);
  const [proPlans, setProPlans] = useState<SubscriptionPlan[]>(PRO_PLANS);
  const [localPlans, setLocalPlans] = useState<SubscriptionPlan[]>(LOCAL_PLANS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPlans = async () => {
      const { data } = await supabase
        .from("medico_subscription_plans")
        .select("plan_key, name, price, duration_months, plan_tier")
        .eq("is_active", true);

      if (data && data.length > 0) {
        const built = data.map(buildPlanFromDb);
        const withSavings = calculateSavings(built);
        setStarterPlans(withSavings.filter((p) => p.tier === "starter"));
        setProPlans(withSavings.filter((p) => p.tier === "pro"));
        const dbLocal = withSavings.filter((p) => p.tier === "local");
        if (dbLocal.length > 0) setLocalPlans(dbLocal);
      }
      setLoading(false);
    };
    fetchPlans();
  }, []);

  // Starter/Pro are retired: only the Local plan is offered anywhere. Retired
  // plans stay resolvable by id so existing subscriptions and history still read.
  const allPlans = [...localPlans, ...starterPlans, ...proPlans];
  const getPlanById = (id: string) => allPlans.find((p) => p.id === id);
  const retired: SubscriptionPlan[] = [];

  return { starterPlans: retired, proPlans: retired, localPlans, allPlans, getPlanById, loading };
};
