import { supabase } from "@/lib/supabase";

export interface GroupLoyalty {
  stamps: number;
  wallet_balance: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  membership: any | null;
  customer_name?: string | null;
}

/**
 * LINKup grouped loyalty: stamps, wallet and active membership shared across
 * grouped branches by customer phone. Behaves like per-store data when the
 * branch is not in a group.
 */
export async function getGroupLoyalty(storeId: string, phone: string): Promise<GroupLoyalty> {
  const clean = (phone || "").replace(/[^0-9]/g, "");
  const { data, error } = await (supabase as any).rpc("get_medico_group_loyalty", {
    _store_id: storeId,
    _customer_phone: clean,
  });
  if (error) throw error;
  const d = (data ?? {}) as Record<string, any>;
  const m = d.membership;
  const membership = m && typeof m === "object" && Object.keys(m).length > 0 ? m : null;
  return {
    stamps: Number(d.stamps ?? 0) || 0,
    wallet_balance: Number(d.wallet_balance ?? d.group_balance ?? 0) || 0,
    membership,
    customer_name: d.customer_name ?? membership?.customer_name ?? null,
  };
}

/** Active membership from any grouped branch, or null when expired/absent. */
export async function getGroupMembership(storeId: string, phone: string) {
  const g = await getGroupLoyalty(storeId, phone);
  const m = g.membership;
  if (!m) return null;
  if (m.end_date && new Date(m.end_date).getTime() < Date.now()) return null;
  return m;
}

/**
 * Find the wallet customer row for a phone, falling back to a grouped branch's
 * row when this branch has none. Balance is the group balance.
 */
export async function resolveWalletCustomer(
  storeId: string,
  phone: string,
): Promise<{ id: string; name: string | null; balance: number } | null> {
  const { data: local } = await (supabase as any)
    .from("medico_customers")
    .select("id, name, wallet_balance")
    .eq("store_id", storeId)
    .eq("phone", phone)
    .maybeSingle();
  const group = await getGroupLoyalty(storeId, phone).catch(() => null);
  if (local?.id) {
    return { id: local.id, name: local.name ?? null, balance: group ? group.wallet_balance : Number(local.wallet_balance) || 0 };
  }
  if (!group || group.wallet_balance <= 0) return null;
  const { data: others } = await (supabase as any)
    .from("medico_customers")
    .select("id, name, wallet_balance")
    .eq("phone", phone)
    .neq("store_id", storeId)
    .order("wallet_balance", { ascending: false })
    .limit(1);
  const o = (others || [])[0];
  if (!o?.id) return null;
  return { id: o.id, name: o.name ?? group.customer_name ?? null, balance: group.wallet_balance };
}
