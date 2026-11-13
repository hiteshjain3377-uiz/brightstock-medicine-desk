import { cq, ck } from "@/lib/offline/cached-query";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { getEffectivePlanType, type PlanTier } from "@/lib/subscription-plans";
import { hasPlanFeature, getCounterLimit, resolveSubscriptionTier, type EntitlementSubscription } from "@/lib/plan-entitlements";

interface TierState { storeId: string | null; tier: PlanTier | null; planType: string | null; loading: boolean }

export const useSubscriptionTier = (storeId: string | null) => {
  const [state, setState] = useState<TierState>({ storeId: null, tier: null, planType: null, loading: true });

  useEffect(() => {
    let alive = true;
    let request = 0;
    setState({ storeId, tier: null, planType: null, loading: Boolean(storeId) });
    if (!storeId) return;
    const refresh = async () => {
      const currentRequest = ++request;
      try {
        const { data, error } = await cq(ck(storeId, "subscription:entitlements"), () => supabase.from("medico_store_subscriptions")
          .select("plan_type, upi_transaction_id, start_date, end_date, payment_status")
          .eq("store_id", storeId).order("created_at", { ascending: false }), { fresh: true, offlineOnlyFallback: true });
        if (!alive || currentRequest !== request) return;
        const subscriptions = error ? [] : (data || []) as EntitlementSubscription[];
        const tier = resolveSubscriptionTier(subscriptions);
        const active = subscriptions.find(sub => resolveSubscriptionTier([sub]) !== null);
        setState({ storeId, tier, planType: active ? getEffectivePlanType(active.plan_type, active.upi_transaction_id) : null, loading: false });
      } catch {
        if (alive && currentRequest === request) setState({ storeId, tier: null, planType: null, loading: false });
      }
    };
    void refresh();
    const channel = supabase.channel(`plan-entitlements-${storeId}-${Math.random()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "medico_store_subscriptions", filter: `store_id=eq.${storeId}` }, refresh)
      .subscribe();
    const timer = setInterval(refresh, 30000);
    const visible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", visible);
    return () => { alive = false; clearInterval(timer); document.removeEventListener("visibilitychange", visible); void supabase.removeChannel(channel); };
  }, [storeId]);

  const tier = state.storeId === storeId ? state.tier : null;
  return {
    tier,
    isLoading: Boolean(storeId) && (state.storeId !== storeId || state.loading),
    isPro: tier === "pro",
    isLocal: tier === "local",
    planType: state.storeId === storeId ? state.planType : null,
    hasFeature: (feature: string) => hasPlanFeature(tier, feature),
    counterLimit: getCounterLimit(tier),
  };
};