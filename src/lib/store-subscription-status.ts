import { supabase } from "@/lib/supabase";

export interface MainSubscriptionStatus {
  id: string;
  plan_type: string;
  start_date: string;
  end_date: string | null;
  payment_status: string;
  amount: number;
}

const ACTIVE_PAYMENT_STATUSES = ["completed", "paid"];

export const isActiveMainSubscription = (subscription: MainSubscriptionStatus) => {
  if (!ACTIVE_PAYMENT_STATUSES.includes(subscription.payment_status)) return false;
  if (new Date(subscription.start_date) > new Date()) return false;
  if (!subscription.end_date) return true;
  return new Date(subscription.end_date) > new Date();
};

export async function getActiveMainSubscription(storeId: string) {
  const { data } = await supabase
    .from("medico_store_subscriptions")
    .select("id, plan_type, start_date, end_date, payment_status, amount, created_at")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  return ((data || []) as MainSubscriptionStatus[]).find(isActiveMainSubscription) || null;
}

export async function activateStoreIfMainPlanActive(storeId: string) {
  const activeSubscription = await getActiveMainSubscription(storeId);
  if (!activeSubscription) return null;

  await supabase
    .from("medico_stores")
    .update({ status: "active" })
    .eq("id", storeId)
    .eq("status", "frozen");

  return activeSubscription;
}