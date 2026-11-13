// Revokes a (store, software) connection: marks status revoked in SALEzy,
// updates the add-on's Supabase row to revoked, fires connection.revoked webhook.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, jsonResponse } from "../_shared/addon-integration.ts";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/host-client.ts";

const HOST_URL = getHostUrl();
const HOST_KEY = getHostServiceRoleKey();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { store_id, software_id, reason } = await req.json();
    if (!store_id || !software_id) {
      return jsonResponse({ error: "store_id and software_id are required" }, 400);
    }

    const admin = createClient(HOST_URL, HOST_KEY, { auth: { persistSession: false } });

    const { data: conn } = await admin
      .from("medico_store_addon_connections")
      .select("id, status")
      .eq("store_id", store_id)
      .eq("software_id", software_id)
      .eq("status", "active")
      .maybeSingle();

    if (!conn) return jsonResponse({ revoked: false, message: "No active connection found" });

    await admin.from("medico_store_addon_connections")
      .update({ status: "revoked", revoked_at: new Date().toISOString() })
      .eq("id", conn.id);

    // Update add-on's Supabase
    const { data: software } = await admin
      .from("medico_platform_softwares")
      .select("addon_supabase_url, addon_supabase_anon_key, webhook_enabled, webhook_endpoint")
      .eq("id", software_id)
      .maybeSingle();

    if (software?.addon_supabase_url && software?.addon_supabase_anon_key) {
      try {
        const addonClient = createClient(software.addon_supabase_url, software.addon_supabase_anon_key, {
          auth: { persistSession: false },
        });
        await addonClient.from("SALEzy_connections")
          .update({ status: "revoked", revoked_at: new Date().toISOString() })
          .eq("store_id", store_id);
      } catch (_) { /* non-fatal */ }
    }

    if (software?.webhook_enabled && software?.webhook_endpoint) {
      try {
        await admin.functions.invoke("menufy-webhook-dispatch", {
          body: {
            store_id,
            software_id,
            event: "connection.revoked",
            data: { reason: reason || "manual_revoke" },
          },
        });
      } catch (_) { /* logged inside dispatcher */ }
    }

    return jsonResponse({ revoked: true });
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 500);
  }
});
