import { supabase } from "@/lib/supabase";
import { supabase as cloud } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/demo-supabase";
import { shouldRouteLocal, getCurrentLocalStoreId } from "@/lib/current-local-store";
import { cq, ck, writeCached } from "@/lib/offline/cached-query";
import type { MembershipMinimums, MembershipTier } from "./membership-minimum";

const deviceOnly = (storeId: string) => isDemoMode() || (shouldRouteLocal() && getCurrentLocalStoreId() === storeId);

export async function readMembershipMinimums(storeId: string): Promise<MembershipMinimums> {
  const result = await cq<MembershipMinimums>(ck(storeId, "membership:minimums"), async () => {
    if (deviceOnly(storeId)) {
      const { data, error } = await (supabase as any).from("medico_membership_plans").select("*").eq("store_id", storeId);
      return { data: Object.fromEntries((data || []).map((p: any) => [p.tier, p.min_order_value ?? null])), error };
    }
    const { data, error } = await (cloud as any).rpc("medico_get_membership_plan_minimums", { _store_id: storeId });
    return { data: Object.fromEntries((data || []).map((p: { tier: MembershipTier; min_order_value: number | null }) => [p.tier, p.min_order_value == null ? null : Number(p.min_order_value)])), error };
  }, { fresh: true, exact: true });
  if (result.error || !result.data) throw new Error("Membership minimums are unavailable. Connect and retry.");
  return result.data;
}

export async function saveMembershipPlan(storeId: string, tier: MembershipTier, plan: Record<string, unknown>, minimum: number | null) {
  let id: string | undefined;
  if (deviceOnly(storeId)) {
    const result = await (supabase as any).from("medico_membership_plans")
      .upsert({ ...plan, store_id: storeId, tier, min_order_value: minimum }, { onConflict: "store_id,tier" }).select("id").single();
    if (result.error) throw new Error("Failed to save plan.");
    id = result.data?.id;
  } else {
    let password: string | null = null;
    try {
      const store = JSON.parse(localStorage.getItem("currentStore") || "null");
      if (store?.id === storeId) password = store.admin_password || store.access_code || null;
    } catch { /* server verification remains required */ }
    if (!password) throw new Error("Sign in to the store again to save the membership plan.");
    const { data, error } = await cloud.functions.invoke("medico-manage-membership-plan", {
      body: { store_id: storeId, tier, password, plan, min_order_value: minimum },
    });
    if (error || data?.error) throw new Error(data?.error || "Could not sync the membership plan. Please retry.");
    id = data?.id;
  }
  const minima = await readMembershipMinimums(storeId);
  await writeCached(ck(storeId, "membership:minimums"), { ...minima, [tier]: minimum });
  // Replace the reference snapshot, so reopening POS never retains the old percentages.
  const { data, error } = await (supabase as any).from("medico_membership_plans").select("*").eq("store_id", storeId).eq("is_enabled", true);
  if (!error) await writeCached(ck(storeId, "membership_plans"), data);
  return id;
}