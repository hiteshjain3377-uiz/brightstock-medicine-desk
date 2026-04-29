// Fire-and-forget webhook dispatch to all connected add-ons that subscribe to a given event.
// Lookup is server-side in the menufy-webhook-dispatch Edge Function — we just need to
// call it once per (software_id) connection that the store has active for this event.
import { supabase } from "@/integrations/supabase/client";

export type AddonEvent =
  | "order.completed"
  | "order.created"
  | "expense.created"
  | "cash_register.closed"
  | "customer.created";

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
  if (!storeId) return;
  try {
    const { data: connections } = await supabase
      .from("store_addon_connections")
      .select("software_id")
      .eq("store_id", storeId)
      .eq("status", "active");

    if (!connections || connections.length === 0) return;

    // Fire all in parallel; ignore failures so UI flow is never blocked.
    await Promise.allSettled(
      connections.map((c: any) =>
        supabase.functions.invoke("menufy-webhook-dispatch", {
          body: { store_id: storeId, software_id: c.software_id, event, data },
        }),
      ),
    );
  } catch (e) {
    console.warn("[addon-webhooks] dispatch failed", e);
  }
}
