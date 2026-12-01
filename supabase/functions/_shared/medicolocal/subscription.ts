export const LOCAL_PLAN_KEYS = ['local_3', 'local_6', 'local_12'] as const;
export type LocalPlanKey = typeof LOCAL_PLAN_KEYS[number];
export function localSubscription(storeId: string, plan: { plan_key: string; duration_months: number; price: number; plan_tier: string; is_active: boolean }, now = new Date()) {
  const months = Number(plan.plan_key.split('_')[1]);
  if (!LOCAL_PLAN_KEYS.includes(plan.plan_key as LocalPlanKey) || plan.plan_tier !== 'local' || !plan.is_active || plan.duration_months !== months || !Number.isFinite(Number(plan.price)) || Number(plan.price) <= 0) throw new Error('Select an active 3-, 6-, or 12-month Local plan.');
  const end = new Date(now);
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(now.getUTCDate(), lastDay));
  return { store_id: storeId, plan_type: plan.plan_key, amount: Number(plan.price), start_date: now.toISOString(), end_date: end.toISOString(), payment_status: 'completed', upi_transaction_id: null, is_legacy: false };
}