import { supabase } from "@/lib/supabase";
import type { AddonKey } from "@/lib/subscription-plans";

async function enableModuleSetting(table: "medico_stamp_settings" | "medico_membership_settings", storeId: string) {
  const { data: existing, error: selectError } = await (supabase as any)
    .from(table)
    .select("id")
    .eq("store_id", storeId)
    .maybeSingle();

  if (selectError) throw selectError;

  if (existing?.id) {
    const { error } = await (supabase as any)
      .from(table)
      .update({ is_enabled: true })
      .eq("id", existing.id);
    if (error) throw error;
    return;
  }

  const { error } = await (supabase as any)
    .from(table)
    .insert({ store_id: storeId, is_enabled: true });
  if (error) throw error;
}

export async function enableStoreAddonFeatures(storeId: string, addonKeys: AddonKey[]) {
  const keys = Array.from(new Set(addonKeys));
  if (!storeId || keys.length === 0) return;

  const storePatch: Record<string, boolean> = { require_customer_details: true };
  if (keys.includes("whatsapp_bill")) storePatch.whatsapp_bill_enabled = true;
  if (keys.includes("virtual_wallet")) storePatch.wallet_enabled = true;

  const { error: storeError } = await (supabase as any)
    .from("medico_stores")
    .update(storePatch)
    .eq("id", storeId);
  if (storeError) throw storeError;

  if (keys.includes("loyalty_card")) {
    await enableModuleSetting("medico_stamp_settings", storeId);
  }

  if (keys.includes("membership")) {
    await enableModuleSetting("medico_membership_settings", storeId);
  }
}