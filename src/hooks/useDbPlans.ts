import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  STARTER_PLANS,
  GROWTH_PLANS,
  PRO_PLANS,
  buildPlanFromDb,
  calculateSavings,
  type SubscriptionPlan,
} from "@/lib/subscription-plans";

/** Fetches subscription plans from DB; falls back to hardcoded plans. */
export const useDbPlans = () => {
  const [starterPlans, setStarterPlans] = useState<SubscriptionPlan[]>(STARTER_PLANS);
  const [growthPlans, setGrowthPlans] = useState<SubscriptionPlan[]>(GROWTH_PLANS);
  const [proPlans, setProPlans] = useState<SubscriptionPlan[]>(PRO_PLANS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPlans = async () => {
      const { data } = await supabase
        .from("subscription_plans")
        .select("plan_key, name, price, duration_months, plan_tier")
        .eq("is_active", true);

      if (data && data.length > 0) {
        const built = data.map(buildPlanFromDb);
        const withSavings = calculateSavings(built);
        setStarterPlans(withSavings.filter((p) => p.tier === "starter"));
        setGrowthPlans(withSavings.filter((p) => p.tier === "growth"));
        setProPlans(withSavings.filter((p) => p.tier === "pro"));
      }
      setLoading(false);
    };
    fetchPlans();
  }, []);

  const allPlans = [...starterPlans, ...growthPlans, ...proPlans];
  const getPlanById = (id: string) => allPlans.find((p) => p.id === id);

  return { starterPlans, growthPlans, proPlans, allPlans, getPlanById, loading };
};
