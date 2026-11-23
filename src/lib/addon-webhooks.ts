// Fire-and-forget webhook dispatch to all connected add-ons that subscribe to a given event.
// Lookup is server-side in the SALEzy-webhook-dispatch Edge Function — we just need to
// call it once per (software_id) connection that the store has active for this event.
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { getStorageModeSync } from "@/lib/storage-mode";
import { isDemoMode, DEMO_STORE_ID } from "@/lib/demo-supabase";

export type AddonEvent =
  | "order.completed"
  | "order.created"
  | "return.created"
  | "expense.created"
  | "cash_register.closed"
  | "customer.created"
  | "inventory.snapshot"
  | "staff.snapshot"
  | "customers.snapshot"
  | "expenses.snapshot"
  | "cash_register.snapshot";

function readStoreAuthHeaders(storeId: string): Record<string, string> {
  const headers: Record<string, string> = {};
  try {
    if (typeof localStorage !== "undefined") {
      const rawStore = localStorage.getItem("currentStore");
      const store = rawStore ? JSON.parse(rawStore) : null;
      if (store?.id === storeId && typeof store.access_code === "string" && store.access_code.trim()) {
        headers["x-store-access-code"] = store.access_code.trim();
      }
      const sessionToken = localStorage.getItem("storeAdminSessionToken");
      if (sessionToken && sessionToken.length >= 20) {
        headers["x-store-session-token"] = sessionToken;
      }
    }
    if (typeof sessionStorage !== "undefined") {
      const prefix = `salezy:order-staff:${storeId}:`;
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (!k || !k.startsWith(prefix)) continue;
        const saved = JSON.parse(sessionStorage.getItem(k) || "null");
        if (saved?.expiresAt > Date.now() && typeof saved.token === "string") {
          headers["x-staff-token"] = saved.token;
          break;
        }
      }
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return headers;
}

/**
 * Dispatches an event to every add-on the given store has connected.
 * The dispatcher Edge Function will silently skip any software whose
 * webhook is disabled or whose endpoint isn't configured.
 */
export async function fireAddonEvent(
  storeId: string,
  event: AddonEvent,
  data: Record<string, any>,
): Promise<void> {
  if (!storeId || isDemoMode() || storeId === DEMO_STORE_ID) return;
  if (getStorageModeSync(storeId) === "local") return;
  try {
    const authHeaders = readStoreAuthHeaders(storeId);
    // New generic dispatcher reads installed_addons itself, so we just fire once per store.
    await edgeClient.functions.invoke("addon-push", {
      body: { store_id: storeId, event, data },
      ...(Object.keys(authHeaders).length > 0 ? { headers: authHeaders } : {}),
    });
  } catch (e) {
    console.warn("[addon-webhooks] dispatch failed", e);
  }
}
