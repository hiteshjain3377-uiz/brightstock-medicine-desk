import { LOCAL_FEATURES, STARTER_FEATURES, PRO_FEATURES, getTierFromSubscription, type PlanTier } from "./subscription-plans";

export const hasPlanFeature = (tier: PlanTier | null, feature: string): boolean => {
  if (!tier) return false;
  if (tier === "local") return LOCAL_FEATURES.includes(feature);
  return STARTER_FEATURES.includes(feature) || (tier === "pro" && PRO_FEATURES.includes(feature));
};

export const getCounterLimit = (tier: PlanTier | null): number =>
  hasPlanFeature(tier, "Cash Counters (Multiple)") ? Infinity :
  hasPlanFeature(tier, "Cash Counter (1 Counter)") ? 1 : 0;

export interface EntitlementSubscription {
  plan_type: string;
  upi_transaction_id?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  payment_status: string;
}

export const resolveSubscriptionTier = (subscriptions: EntitlementSubscription[], now = Date.now()): PlanTier | null => {
  const active = subscriptions.find((sub) =>
    ["completed", "paid"].includes(sub.payment_status) &&
    (!sub.start_date || new Date(sub.start_date).getTime() <= now) &&
    (!sub.end_date || new Date(sub.end_date).getTime() > now)
  );
  return active ? getTierFromSubscription(active.plan_type, active.upi_transaction_id) : null;
};