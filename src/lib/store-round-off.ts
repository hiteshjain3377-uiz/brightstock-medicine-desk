import { supabase as cloud } from "@/integrations/supabase/client";
import { supabase } from "@/lib/supabase";
import { isDemoMode } from "@/lib/demo-supabase";
import { getStorageModeSync } from "@/lib/storage-mode";
import { localFrom } from "@/lib/local-supabase";
import { isOnlineNow } from "@/lib/offline/connectivity";
import { cq, ck, writeCached } from "@/lib/offline/cached-query";

const local = (id: string) => !isDemoMode() && getStorageModeSync(id) === "local";

export async function readStoreRoundOff(storeId: string): Promise<boolean> {
  if (local(storeId) || isDemoMode()) {
    const client = local(storeId) ? localFrom(storeId, "medico_settings") : (supabase as any).from("medico_settings");
    const { data, error } = await client.select("*").eq("id", `round-off:${storeId}`).maybeSingle();
    if (error) throw new Error("Could not load round-off settings.");
    return data?.enabled === true;
  }
  const { data, error } = await cq<boolean>(ck(storeId, "store:round_off"), () =>
    (cloud as any).rpc("medico_get_store_round_off", { _store_id: storeId }), { fresh: true, exact: true });
  if (error) throw new Error("Could not load round-off settings. Connect and reopen billing.");
  return data === true;
}

export async function saveStoreRoundOff(storeId: string, enabled: boolean): Promise<void> {
  if (local(storeId) || isDemoMode()) {
    const client = local(storeId) ? localFrom(storeId, "medico_settings") : (supabase as any).from("medico_settings");
    const { error } = await client.upsert({ id: `round-off:${storeId}`, store_id: storeId, enabled });
    if (error) throw new Error("Could not save round-off settings.");
  } else {
    if (!isOnlineNow()) throw new Error("Connect to save round-off settings.");
    let password: string | null = null;
    try {
      const store = JSON.parse(localStorage.getItem("currentStore") || "null");
      if (store?.id === storeId) password = store.admin_password || store.access_code || null;
    } catch { /* The server must still verify store access. */ }
    if (!password) throw new Error("Sign in to your store again to save round-off settings.");
    const { data, error } = await cloud.functions.invoke("medico-manage-store-round-off", { body: { store_id: storeId, password, enabled } });
    if (error || data?.error || data?.enabled !== enabled) throw new Error(data?.error || "Round-off was not saved. Please retry.");
  }
  await writeCached(ck(storeId, "store:round_off"), enabled);
}