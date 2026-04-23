import { supabase } from "@/integrations/supabase/client";

export type StampRewardType = "flat" | "percentage" | "free_item";

export interface StampSettings {
  id: string;
  store_id: string;
  is_enabled: boolean;
  stamps_required: number;
  reward_type: StampRewardType;
  reward_value: number;
  reward_max_discount: number | null;
  reward_item_id: string | null;
  reward_label: string | null;
}

export interface CustomerStamp {
  id: string;
  store_id: string;
  customer_phone: string;
  customer_name: string | null;
  stamps: number;
  total_earned: number;
  total_redeemed: number;
  last_stamp_at: string | null;
  last_redeemed_at: string | null;
}

export const fetchStampSettings = async (storeId: string): Promise<StampSettings | null> => {
  const { data } = await (supabase as any)
    .from("stamp_settings")
    .select("*")
    .eq("store_id", storeId)
    .maybeSingle();
  return data || null;
};

export const upsertStampSettings = async (
  payload: Partial<StampSettings> & { store_id: string }
) => {
  const { data, error } = await (supabase as any)
    .from("stamp_settings")
    .upsert(payload, { onConflict: "store_id" })
    .select()
    .single();
  if (error) throw error;
  return data as StampSettings;
};

export const fetchCustomerStamp = async (
  storeId: string,
  phone: string
): Promise<CustomerStamp | null> => {
  const { data } = await (supabase as any)
    .from("customer_stamps")
    .select("*")
    .eq("store_id", storeId)
    .eq("customer_phone", phone)
    .maybeSingle();
  return data || null;
};

export const fetchAllCustomerStamps = async (storeId: string): Promise<CustomerStamp[]> => {
  const { data } = await (supabase as any)
    .from("customer_stamps")
    .select("*")
    .eq("store_id", storeId)
    .order("stamps", { ascending: false });
  return (data as CustomerStamp[]) || [];
};

/** Award one stamp to a customer; creates the row if needed. */
export const awardStamp = async (
  storeId: string,
  phone: string,
  name?: string | null
): Promise<CustomerStamp | null> => {
  const settings = await fetchStampSettings(storeId);
  if (!settings || !settings.is_enabled) return null;

  const existing = await fetchCustomerStamp(storeId, phone);
  const now = new Date().toISOString();

  if (existing) {
    const newStamps = Math.min(existing.stamps + 1, settings.stamps_required);
    const { data } = await (supabase as any)
      .from("customer_stamps")
      .update({
        stamps: newStamps,
        total_earned: existing.total_earned + 1,
        last_stamp_at: now,
        customer_name: name || existing.customer_name,
      })
      .eq("id", existing.id)
      .select()
      .single();
    return data;
  }

  const { data } = await (supabase as any)
    .from("customer_stamps")
    .insert({
      store_id: storeId,
      customer_phone: phone,
      customer_name: name || null,
      stamps: 1,
      total_earned: 1,
      last_stamp_at: now,
    })
    .select()
    .single();
  return data;
};

/** Redeem a full card (sets stamps back to 0, increments total_redeemed). */
export const redeemStampCard = async (
  storeId: string,
  phone: string
): Promise<CustomerStamp | null> => {
  const settings = await fetchStampSettings(storeId);
  const existing = await fetchCustomerStamp(storeId, phone);
  if (!settings || !existing) return null;
  if (existing.stamps < settings.stamps_required) return null;

  const { data } = await (supabase as any)
    .from("customer_stamps")
    .update({
      stamps: 0,
      total_redeemed: existing.total_redeemed + 1,
      last_redeemed_at: new Date().toISOString(),
    })
    .eq("id", existing.id)
    .select()
    .single();
  return data;
};

/** Compute the discount value to apply when a customer redeems. */
export const computeStampReward = (
  settings: StampSettings,
  subtotalAfterOtherDiscounts: number,
  freeItemPrice = 0
): { discount: number; label: string } => {
  if (settings.reward_type === "flat") {
    return {
      discount: Math.min(settings.reward_value, subtotalAfterOtherDiscounts),
      label: settings.reward_label || `Stamp reward`,
    };
  }
  if (settings.reward_type === "percentage") {
    let d = (subtotalAfterOtherDiscounts * settings.reward_value) / 100;
    if (settings.reward_max_discount && d > settings.reward_max_discount) {
      d = settings.reward_max_discount;
    }
    return {
      discount: d,
      label: settings.reward_label || `Stamp reward (${settings.reward_value}% off)`,
    };
  }
  // free_item
  return {
    discount: Math.min(freeItemPrice, subtotalAfterOtherDiscounts),
    label: settings.reward_label || `Free item reward`,
  };
};
