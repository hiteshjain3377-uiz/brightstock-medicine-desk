import { supabase as cloud } from "@/integrations/supabase/client";
import { isDemoMode } from "@/lib/demo-supabase";
import type { DeletionMode } from "./order-deletion-access";
const key = (storeId: string, mode: DeletionMode, counterName?: string) => `salezy:order-staff:${storeId}:${mode}:${counterName || ""}`;
export function clearOrderStaffToken(storeId: string, mode: DeletionMode, counterName?: string) {
  sessionStorage.removeItem(key(storeId, mode, counterName));
}
export function getOrderStaffToken(storeId: string, mode: DeletionMode, counterName?: string): string | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key(storeId, mode, counterName)) || "null");
    if (saved?.expiresAt > Date.now() && typeof saved.token === "string") return saved.token;
  } catch { /* No valid session */ }
}
export async function issueOrderStaffSession(storeId: string, mode: DeletionMode, password: string, counterName?: string): Promise<string | undefined> {
  if (isDemoMode()) return;
  const { data, error } = await cloud.functions.invoke("issue-order-staff-session", { body: { store_id: storeId, mode, password, counter_name: counterName } });
  if (error || !data?.token) throw new Error(data?.error || "Please sign in again to authorize order deletion.");
  sessionStorage.setItem(key(storeId, mode, counterName), JSON.stringify({ token: data.token, expiresAt: data.expiresAt }));
  return data.token;
}
export async function resolveOrderStaffToken(storeId: string, mode: DeletionMode, counterName?: string): Promise<string | undefined> {
  if (isDemoMode()) return;
  const token = getOrderStaffToken(storeId, mode, counterName);
  if (token) return token;
  // Existing admin sessions already carry their sign-in credential. Verify it
  // on the server, never trust the stored store ID or role as authorization.
  if (mode === "admin") {
    try {
      const store = JSON.parse(localStorage.getItem("currentStore") || "null");
      if (store?.id === storeId && (store.admin_password || store.access_code))
        return await issueOrderStaffSession(storeId, mode, store.admin_password || store.access_code);
    } catch { /* Fail closed */ }
  }
  throw new Error(mode === "counter" ? "Please sign in to this counter again before sending a deletion request. A counter password must be configured." : "Please sign in to the store again before deleting an order.");
}